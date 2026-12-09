const express = require("express");
const mongoose = require("mongoose");
const router  = express.Router();
const Movie   = require("../models/Movie");
const { requireAdmin, requireAuth } = require("../middleware/auth");
const { sanitizeMovie } = require("../utils/validate");
const {
  publishedFilter,
  isPublished,
  hasPlayableSource,
  toPublicMovie,
  toAdminMovie,
  escapeRegex,
} = require("../utils/movieVisibility");
const {
  createPlaybackToken,
  hasPlaybackAccess,
  getPlaybackSource,
  getSourceHosts,
} = require("../services/playback");

const EXTERNAL_PROVIDERS = ["tmdb", "wikimedia", "internet-archive"];

function isAdmin(req) {
  return req.currentUser && req.currentUser.role === "admin";
}

function externalClause() {
  return {
    $or: [
      { catalogOrigin: "external" },
      { "source.provider": { $in: EXTERNAL_PROVIDERS } },
    ],
  };
}

function existingClause() {
  return {
    $or: [
      { catalogOrigin: { $ne: "external" } },
      { catalogOrigin: { $exists: false } },
    ],
  };
}

// GET /api/movies?search=&category=&type=&featured=&language=&sort=rating|year|title
// Public callers only receive published titles (legacy records with no
// publication status remain visible). Admins receive everything, with a
// computed publication checklist.
router.get("/", async (req, res) => {
  try {
    const { search, category, genre, type, featured, language, sort, limit, origin, publicationStatus, includeUnpublished } = req.query;
    const admin = isAdmin(req);
    const filter = {};
    const and = [];

    if (search)   filter.title    = { $regex: escapeRegex(String(search)), $options: "i" };
    if (category) filter.category = category;
    if (genre)    filter.genre    = genre;
    if (type)     filter.type     = type;
    if (language) filter.language = language;
    if (featured !== undefined && featured !== "") filter.featured = featured === "true";

    if (!admin || (!includeUnpublished && !origin && !publicationStatus)) {
      and.push(publishedFilter());
    } else {
      if (origin === "external") and.push(externalClause());
      if (origin === "existing") and.push(existingClause());
      if (publicationStatus) filter["publication.status"] = String(publicationStatus);
    }

    if (and.length) filter.$and = and;

    const sortMap = {
      rating: { rating: -1 },
      year: { year: -1 },
      title: { title: 1 },
    };
    const query = Movie.find(filter).sort(sortMap[sort] || { createdAt: -1 });
    const max = Math.min(Math.max(parseInt(limit, 10) || 0, 0), 1000);
    const movies = max ? await query.limit(max) : await query;
    const shaped = movies.map((movie) => (admin ? toAdminMovie(movie) : toPublicMovie(movie)));
    res.json({ ok: true, movies: shaped, total: shaped.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/movies/:id/playback — signed URL, active subscription required.
router.get("/:id/playback", requireAuth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: "Movie not found." });
    }
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.status(404).json({ error: "Movie not found." });

    const admin = req.currentUser.role === "admin";
    if (!isPublished(movie) && !admin) {
      return res.status(403).json({ error: "This title is not published for streaming." });
    }
    if (!hasPlayableSource(movie)) {
      return res.status(409).json({
        error: "Streaming playback is not available for this title yet.",
        code: "VIDEO_UNAVAILABLE",
      });
    }
    if (!hasPlaybackAccess(req.currentUser)) {
      return res.status(402).json({
        error: "An active subscription is required to stream this title.",
        code: "SUBSCRIPTION_REQUIRED",
      });
    }

    const source = getPlaybackSource(movie);
    const { token, expiresAt } = createPlaybackToken({
      movieId: String(movie._id),
      userId: String(req.currentUser._id),
      hosts: getSourceHosts(movie),
      preview: admin && !isPublished(movie),
    });

    res.json({
      ok: true,
      type: source.type,
      url: `/api/stream/${encodeURIComponent(String(movie._id))}?token=${encodeURIComponent(token)}`,
      token,
      expiresAt,
      movieId: String(movie._id),
      trailerUrl: movie.trailerUrl || "",
      title: movie.title,
      attribution:
        movie.source && movie.source.attribution
          ? movie.source.attribution
          : "",
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/movies/:id
router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: "Movie not found." });
    }
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.status(404).json({ error: "Movie not found." });
    const admin = isAdmin(req);
    if (!admin && !isPublished(movie)) {
      return res.status(404).json({ error: "Movie not found." });
    }
    res.json({ ok: true, movie: admin ? toAdminMovie(movie) : toPublicMovie(movie) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/movies (admin session required)
router.post("/", requireAdmin, async (req, res) => {
  try {
    const { error, data } = sanitizeMovie(req.body || {});
    if (error) return res.status(400).json({ error });
    if (data.genre === undefined && data.category) data.genre = [data.category];

    // Duplicate guard (exact title + year). Discovery imports have their own
    // stronger dedupe key; this protects manual admin additions too.
    if (String(req.query.allowDuplicate || "") !== "true") {
      const duplicate = await Movie.findOne({
        title: { $regex: `^${escapeRegex(String(data.title).trim())}$`, $options: "i" },
        year: Number(data.year) || new Date().getFullYear(),
      }).select("_id title year");
      if (duplicate) {
        return res.status(409).json({
          error: `“${duplicate.title}” (${duplicate.year}) already exists in the catalog.`,
          duplicate: { id: String(duplicate._id), title: duplicate.title, year: duplicate.year },
        });
      }
    }

    const movie = await Movie.create({
      ...data,
      catalogOrigin: "existing",
      source: {
        provider: "manual",
        metadataSource: "Admin dashboard",
        importedAt: new Date(),
      },
      publication: { status: "published", publishedAt: new Date(), publishedBy: req.currentUser.name || "admin" },
    });
    res.status(201).json({ ok: true, movie: toAdminMovie(movie) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/movies/:id (admin session required)
router.put("/:id", requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: "Movie not found." });
    }
    const { error, data } = sanitizeMovie(req.body || {}, { partial: true });
    if (error) return res.status(400).json({ error });
    const movie = await Movie.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
    if (!movie) return res.status(404).json({ error: "Movie not found." });
    res.json({ ok: true, movie: toAdminMovie(movie) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/movies/:id (admin session required)
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: "Movie not found." });
    }
    const movie = await Movie.findByIdAndDelete(req.params.id);
    if (!movie) return res.status(404).json({ error: "Movie not found." });
    res.json({ ok: true, message: "Movie deleted." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
