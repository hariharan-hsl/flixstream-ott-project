const express = require("express");
const router = express.Router();
const Movie = require("../models/Movie");
const { requireAdmin } = require("../middleware/auth");
const {
  getProviderStatuses,
  requireProvider,
  dedupeKeyFor,
  findDuplicate,
  discover,
  investigate,
} = require("../services/discovery");
const { assertPublicHttpUrl, fetchWithTimeout } = require("../services/discovery/http");
const { getStatus: getHostingStatus } = require("../services/videoHosting");
const {
  getTrailerStatus,
  startBackfillJob,
  getBackfillJob,
  findTrailerFor,
} = require("../services/trailers");
const {
  evaluatePublicationChecks,
  toAdminMovie,
  escapeRegex,
} = require("../utils/movieVisibility");

const EXTERNAL_PROVIDERS = ["tmdb", "wikimedia", "internet-archive"];

function adminName(req) {
  return (req.currentUser && (req.currentUser.name || req.currentUser.email)) || "admin";
}

async function annotateDuplicates(items) {
  return Promise.all(
    items.map(async (item) => {
      const duplicate = await findDuplicate({
        provider: item.provider,
        externalId: item.externalId,
        title: item.title,
        year: item.year,
      });
      return {
        ...item,
        alreadyImported: Boolean(duplicate),
        duplicateOf: duplicate
          ? {
              id: String(duplicate._id),
              title: duplicate.title,
              year: duplicate.year,
              provider: duplicate.source?.provider || "",
            }
          : null,
      };
    })
  );
}

function externalFilter() {
  return {
    $or: [
      { catalogOrigin: "external" },
      { "source.provider": { $in: EXTERNAL_PROVIDERS } },
    ],
  };
}

function withAnd(...clauses) {
  return { $and: clauses.filter(Boolean) };
}

// GET /api/discovery/providers — provider + hosting readiness
router.get("/providers", requireAdmin, (req, res) => {
  res.json({
    ok: true,
    providers: getProviderStatuses(),
    hosting: getHostingStatus(),
    acknowledgement:
      "Publicly accessible metadata or video URLs are not proof of streaming rights. Every external title must be verified and explicitly approved.",
  });
});

// GET /api/discovery/summary — counts for the seven dashboard sections
router.get("/summary", requireAdmin, async (req, res) => {
  try {
    const ext = externalFilter();
    const [existing, external, pendingApproval, published, licensePending, videoIssues, unavailable, publishedAll] =
      await Promise.all([
        Movie.countDocuments({
          $or: [
            { catalogOrigin: { $ne: "external" } },
            { catalogOrigin: { $exists: false } },
          ],
        }),
        Movie.countDocuments(ext),
        Movie.countDocuments(withAnd(ext, { "publication.status": "pending_review" })),
        Movie.countDocuments(withAnd(ext, { "publication.status": "published" })),
        Movie.countDocuments(
          withAnd(ext, {
            "license.status": { $in: ["unknown", "needs_review", "metadata-only"] },
          })
        ),
        Movie.countDocuments(
          withAnd(ext, {
            $or: [
              { "video.available": false },
              { "video.testStatus": "failed" },
              { "publication.status": "unavailable" },
            ],
          })
        ),
        Movie.countDocuments(withAnd(ext, { "publication.status": "unavailable" })),
        Movie.countDocuments({ "publication.status": "published" }),
      ]);

    res.json({
      ok: true,
      counts: {
        existing,
        external,
        pendingApproval,
        published,
        publishedAll,
        licensePending,
        videoIssues,
        unavailable,
      },
      providers: getProviderStatuses(),
      hosting: getHostingStatus(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/discovery/trailers/status — TMDB trailer enrichment status.
router.get("/trailers/status", requireAdmin, async (req, res) => {
  try {
    const status = await getTrailerStatus();
    res.json({ ok: true, ...status });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message, code: err.code });
  }
});

// POST /api/discovery/trailers/backfill — fill missing trailers in the
// background. The admin UI polls GET /trailers/backfill for progress.
router.post("/trailers/backfill", requireAdmin, (req, res) => {
  try {
    const { dryRun, overwrite, onlyMissing, limit } = req.body || {};
    const started = startBackfillJob({
      dryRun: Boolean(dryRun),
      overwrite: Boolean(overwrite),
      onlyMissing: onlyMissing === undefined ? true : Boolean(onlyMissing),
      limit: Math.max(0, Math.min(Number(limit) || 0, 2000)),
    });
    res.status(202).json({ ok: true, job: started });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
});

// GET /api/discovery/trailers/backfill — poll the background job.
router.get("/trailers/backfill", requireAdmin, (req, res) => {
  res.json({ ok: true, job: getBackfillJob() });
});

// GET /api/discovery/discover?provider=wikimedia&q=...&limit=12
router.get("/discover", requireAdmin, async (req, res) => {
  try {
    const { provider, q, limit } = req.query;
    const result = await discover({ provider, query: q, limit });
    const items = await annotateDuplicates(result.items || []);
    res.json({ ok: true, ...result, items });
  } catch (err) {
    res.status(err.statusCode || 502).json({
      error: err.message || "Discovery request failed.",
      code: err.code,
    });
  }
});

// POST /api/discovery/investigate — individual item investigation
router.post("/investigate", requireAdmin, async (req, res) => {
  try {
    const { provider, externalId, title } = req.body || {};
    if (!provider || (!externalId && !title)) {
      return res.status(400).json({ error: "Provider and item id/title are required." });
    }
    const item = await investigate({ provider, externalId, title });
    const [annotated] = await annotateDuplicates([item]);
    res.json({ ok: true, item: annotated });
  } catch (err) {
    res.status(err.statusCode || 502).json({
      error: err.message || "Could not investigate this item.",
      code: err.code,
    });
  }
});

// POST /api/discovery/import — re-fetches the item server-side, then stores
// it as pending_review. Client-supplied license/video data is never trusted.
router.post("/import", requireAdmin, async (req, res) => {
  try {
    const { provider, externalId, title } = req.body || {};
    if (!provider || (!externalId && !title)) {
      return res.status(400).json({ error: "Provider and item id/title are required." });
    }
    requireProvider(provider);

    const item = await investigate({ provider, externalId, title });
    const duplicate = await findDuplicate({
      provider: item.provider,
      externalId: item.externalId,
      title: item.title,
      year: item.year,
    });
    if (duplicate) {
      return res.status(409).json({
        error: `“${duplicate.title}” is already in the catalog. Duplicate records are blocked.`,
        duplicate: {
          id: String(duplicate._id),
          title: duplicate.title,
          year: duplicate.year,
        },
      });
    }

    const video = item.video || {};
    const hasVideo = Boolean(video.available && (video.playbackUrl || video.hlsUrl));
    const category = item.category || "Documentary";

    const doc = {
      // Existing catalog fields
      title: item.title,
      description: item.description || "",
      poster: item.poster || "",
      backdrop: item.backdrop || item.poster || "",
      trailerUrl: item.trailerUrl || "",
      category,
      genre: Array.isArray(item.genre) && item.genre.length ? item.genre : [category],
      year: Number(item.year) || new Date().getFullYear(),
      language: item.language || "English",
      duration: item.duration || "",
      rating: 0,
      type: "movie",
      featured: false,
      director: item.creator || "",
      platform: item.providerLabel || provider,
      cast: [],

      // Commercial catalog metadata
      catalogOrigin: "external",
      source: {
        provider: item.provider,
        externalId: String(item.externalId),
        sourceUrl: item.source?.sourceUrl || "",
        metadataSource: item.source?.metadataSource || "",
        attribution: item.source?.attribution || "",
        discoveredAt: item.source?.discoveredAt || new Date(),
        importedAt: new Date(),
      },
      license: {
        name: item.license?.name || "Unverified",
        url: item.license?.url || "",
        commercialUseAllowed: Boolean(item.license?.commercialUseAllowed),
        requiresAttribution: Boolean(item.license?.requiresAttribution),
        shareAlike: Boolean(item.license?.shareAlike),
        attribution: item.source?.attribution || "",
        status: item.license?.status || "needs_review",
        notes: item.license?.reason || "",
      },
      video: {
        playbackUrl: video.playbackUrl || "",
        hlsUrl: video.hlsUrl || "",
        format: video.format || "none",
        mimeType: video.mimeType || "",
        hostingProvider: video.hostingProvider || provider,
        hostedByUs: false,
        available: hasVideo,
        testStatus: "untested",
        testMessage: "",
      },
      verification: {
        metadataSourceRecorded: Boolean(item.source?.metadataSource || item.source?.sourceUrl),
        videoSourceVerified: false,
        commercialRightsConfirmed: false,
        licenseRequirementsSatisfied: false,
        playbackTested: false,
        notes: item.rightsNote || "",
      },
      publication: {
        status: "pending_review",
      },
      dedupeKey: dedupeKeyFor(item.provider, item.externalId),
    };

    let movie;
    try {
      movie = await Movie.create(doc);
    } catch (err) {
      if (err && err.code === 11000) {
        return res.status(409).json({ error: "This external title has already been imported." });
      }
      throw err;
    }

    res.status(201).json({
      ok: true,
      movie: toAdminMovie(movie),
      message: "Imported as pending review. Complete license, video and playback checks before publishing.",
    });
  } catch (err) {
    res.status(err.statusCode || 502).json({
      error: err.message || "Import failed.",
      code: err.code,
    });
  }
});

// POST /api/discovery/movies/:id/trailer — refresh one title's trailer.
router.post("/movies/:id/trailer", requireAdmin, async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.status(404).json({ error: "Movie not found." });

    const match = await findTrailerFor(movie);
    if (!match) {
      return res.status(404).json({ error: "No trailer was found on TMDB for this title." });
    }
    movie.trailerUrl = match.trailerUrl;
    await movie.save();

    res.json({ ok: true, movie: toAdminMovie(movie), trailer: match });
  } catch (err) {
    res.status(err.statusCode || 502).json({ error: err.message, code: err.code });
  }
});

// PUT /api/discovery/movies/:id/license — record rights + license evidence
router.put("/movies/:id/license", requireAdmin, async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.status(404).json({ error: "Movie not found." });

    const {
      licenseName,
      licenseUrl,
      commercialUseAllowed,
      requiresAttribution,
      shareAlike,
      attribution,
      evidenceUrl,
      notes,
      confirm,
    } = req.body || {};

    const allowsCommercial = Boolean(commercialUseAllowed);
    if (licenseUrl && String(licenseUrl).trim()) {
      assertPublicHttpUrl(licenseUrl);
    }
    if (evidenceUrl && String(evidenceUrl).trim()) {
      assertPublicHttpUrl(evidenceUrl);
    }
    if (allowsCommercial && confirm) {
      const evidence = String(evidenceUrl || "").trim();
      const note = String(notes || "").trim();
      if (!evidence && note.length < 10) {
        return res.status(400).json({
          error: "Record a rights-evidence URL or at least 10 characters of verification notes before confirming commercial rights.",
        });
      }
    }

    const attributionText = String(attribution || "").trim() || movie.source?.attribution || "";

    movie.license = {
      ...(movie.license?.toObject ? movie.license.toObject() : movie.license || {}),
      name: String(licenseName || movie.license?.name || "").trim(),
      url: String(licenseUrl || movie.license?.url || "").trim(),
      commercialUseAllowed: allowsCommercial,
      requiresAttribution: Boolean(requiresAttribution),
      shareAlike: Boolean(shareAlike),
      attribution: attributionText,
      status: allowsCommercial && confirm ? "verified" : allowsCommercial ? "needs_review" : "rejected",
      verifiedBy: allowsCommercial && confirm ? adminName(req) : "",
      verifiedAt: allowsCommercial && confirm ? new Date() : null,
      notes: String(notes || "").trim(),
    };
    movie.source = {
      ...(movie.source?.toObject ? movie.source.toObject() : movie.source || {}),
      provider: movie.source?.provider || "manual",
      attribution: attributionText,
    };
    movie.verification = {
      ...(movie.verification?.toObject ? movie.verification.toObject() : movie.verification || {}),
      metadataSourceRecorded: Boolean(movie.source?.metadataSource || movie.source?.sourceUrl),
      commercialRightsConfirmed: allowsCommercial && Boolean(confirm),
      licenseRequirementsSatisfied:
        allowsCommercial &&
        Boolean(confirm) &&
        (!requiresAttribution || Boolean(attributionText)),
      rightsEvidenceUrl: String(evidenceUrl || "").trim(),
      verifiedBy: allowsCommercial && confirm ? adminName(req) : "",
      verifiedAt: allowsCommercial && confirm ? new Date() : null,
      notes: String(notes || "").trim(),
    };
    await movie.save();

    res.json({
      ok: true,
      movie: toAdminMovie(movie),
      message:
        allowsCommercial && confirm
          ? "License verification recorded. This does not publish the movie automatically."
          : "License status saved. Commercial rights are not confirmed.",
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/discovery/movies/:id/video — attach authorized MP4/HLS source
router.put("/movies/:id/video", requireAdmin, async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.status(404).json({ error: "Movie not found." });

    const playbackUrl = String(req.body?.playbackUrl || "").trim();
    const hlsUrl = String(req.body?.hlsUrl || "").trim();
    if (!playbackUrl && !hlsUrl) {
      return res.status(400).json({ error: "Provide an MP4/WebM URL or an HLS (.m3u8) URL." });
    }
    if (playbackUrl) assertPublicHttpUrl(playbackUrl);
    if (hlsUrl) assertPublicHttpUrl(hlsUrl);

    movie.video = {
      ...(movie.video?.toObject ? movie.video.toObject() : movie.video || {}),
      playbackUrl,
      hlsUrl,
      format: hlsUrl ? "hls" : "mp4",
      hostingProvider: String(req.body?.hostingProvider || movie.video?.hostingProvider || "external"),
      hostedByUs: Boolean(req.body?.hostedByUs),
      available: false,
      testStatus: "untested",
      testMessage: "URL changed — run the playback test before publishing.",
      testedAt: null,
    };
    movie.verification = {
      ...(movie.verification?.toObject ? movie.verification.toObject() : movie.verification || {}),
      videoSourceVerified: false,
      playbackTested: false,
    };
    await movie.save();

    res.json({ ok: true, movie: toAdminMovie(movie) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/discovery/movies/:id/test-video — real playback availability test
router.post("/movies/:id/test-video", requireAdmin, async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.status(404).json({ error: "Movie not found." });

    const rawUrl = movie.video?.hlsUrl || movie.video?.playbackUrl;
    if (!rawUrl) {
      return res.status(400).json({ error: "No video URL is attached to this movie." });
    }
    const url = assertPublicHttpUrl(rawUrl).href;
    const isHls = Boolean(movie.video?.hlsUrl) || /\.m3u8(\?|$)/i.test(url);
    const started = Date.now();

    let passed = false;
    let message = "";
    try {
      const resUpstream = await fetchWithTimeout(
        url,
        {
          method: "GET",
          headers: { Range: "bytes=0-4095", Accept: "*/*" },
          redirect: "follow",
        },
        18000
      );

      if (!resUpstream.ok && resUpstream.status !== 206) {
        message = `Upstream responded ${resUpstream.status}.`;
      } else {
        const contentType = String(resUpstream.headers.get("content-type") || "").toLowerCase();
        if (isHls) {
          const text = await resUpstream.text();
          if (/#EXTM3U/i.test(text) && /#EXT/i.test(text)) {
            passed = true;
            message = "Valid HLS manifest received.";
          } else {
            message = "Response was not a valid HLS manifest.";
          }
        } else {
          const looksVideo =
            /^video\//.test(contentType) ||
            /octet-stream/.test(contentType) ||
            /\.(mp4|m4v|webm|ogv|mov)(\?|$)/i.test(url);
          if (looksVideo) {
            passed = true;
            message = `Video responded ${resUpstream.status} (${contentType || "unknown type"}).`;
          } else {
            message = `Unexpected content type: ${contentType || "none"}.`;
          }
          // Release the body without downloading the whole file.
          try { await resUpstream.body?.cancel(); } catch { /* ignore */ }
        }
      }
    } catch (err) {
      message = err.name === "AbortError" ? "Playback test timed out." : err.message;
    }

    const checkedAt = new Date();
    movie.video = {
      ...(movie.video?.toObject ? movie.video.toObject() : movie.video || {}),
      available: passed,
      testedAt: checkedAt,
      testStatus: passed ? "passed" : "failed",
      testMessage: `${message} (${Date.now() - started} ms)`,
    };
    movie.verification = {
      ...(movie.verification?.toObject ? movie.verification.toObject() : movie.verification || {}),
      videoSourceVerified: passed,
      playbackTested: passed,
    };
    if (!passed && movie.publication?.status === "published") {
      movie.publication.status = "unavailable";
      movie.publication.rejectionReason = "Playback test failed.";
    }
    await movie.save();

    res.json({
      ok: true,
      passed,
      message: movie.video.testMessage,
      movie: toAdminMovie(movie),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/discovery/movies/:id/publish — enforces all five publication rules
router.post("/movies/:id/publish", requireAdmin, async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.status(404).json({ error: "Movie not found." });

    const evaluation = evaluatePublicationChecks(movie);
    if (!evaluation.canPublish) {
      return res.status(400).json({
        error: `Publication blocked: ${evaluation.missing.join("; ")}.`,
        publicationChecks: evaluation,
      });
    }

    movie.publication = {
      ...(movie.publication?.toObject ? movie.publication.toObject() : movie.publication || {}),
      status: "published",
      publishedAt: new Date(),
      publishedBy: adminName(req),
      rejectionReason: "",
    };
    await movie.save();

    res.json({ ok: true, movie: toAdminMovie(movie), message: "Movie published for streaming." });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/discovery/movies/:id/unpublish
router.post("/movies/:id/unpublish", requireAdmin, async (req, res) => {
  try {
    const movie = await Movie.findByIdAndUpdate(
      req.params.id,
      { $set: { "publication.status": "pending_review", "publication.publishedAt": null } },
      { new: true }
    );
    if (!movie) return res.status(404).json({ error: "Movie not found." });
    res.json({ ok: true, movie: toAdminMovie(movie), message: "Movie unpublished and returned to pending review." });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/discovery/movies/:id/reject
router.post("/movies/:id/reject", requireAdmin, async (req, res) => {
  try {
    const reason = String(req.body?.reason || "Rights could not be verified.").slice(0, 500);
    const movie = await Movie.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          "publication.status": "rejected",
          "publication.rejectionReason": reason,
          "publication.publishedAt": null,
        },
      },
      { new: true }
    );
    if (!movie) return res.status(404).json({ error: "Movie not found." });
    res.json({ ok: true, movie: toAdminMovie(movie), message: "Movie rejected." });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/discovery/movies/:id/mark-unavailable
router.post("/movies/:id/mark-unavailable", requireAdmin, async (req, res) => {
  try {
    const movie = await Movie.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          "publication.status": "unavailable",
          "publication.publishedAt": null,
          "video.available": false,
          "verification.playbackTested": false,
          "verification.videoSourceVerified": false,
        },
      },
      { new: true }
    );
    if (!movie) return res.status(404).json({ error: "Movie not found." });
    res.json({ ok: true, movie: toAdminMovie(movie), message: "Movie marked unavailable." });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/discovery/duplicate-check?title=...&year=...
router.get("/duplicate-check", requireAdmin, async (req, res) => {
  try {
    const { title, year, provider, externalId } = req.query;
    if (!title && !externalId) return res.status(400).json({ error: "Title or external id is required." });
    const duplicate = await findDuplicate({
      provider,
      externalId,
      title: title ? String(title) : "",
      year: year ? Number(year) : undefined,
    });
    res.json({ ok: true, duplicate: duplicate ? toAdminMovie(duplicate) : null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/discovery/search-titles?q= — quick existing-catalog lookup
router.get("/search-titles", requireAdmin, async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    if (!q) return res.json({ ok: true, movies: [] });
    const movies = await Movie.find({
      title: { $regex: escapeRegex(q), $options: "i" },
    })
      .select("title year poster catalogOrigin publication.status source.provider")
      .limit(20);
    res.json({ ok: true, movies });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
