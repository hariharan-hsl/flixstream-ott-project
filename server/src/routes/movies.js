const express = require("express");
const router  = express.Router();
const Movie   = require("../models/Movie");
const { requireAdmin } = require("../middleware/auth");
const { sanitizeMovie } = require("../utils/validate");

// GET /api/movies?search=&category=&type=&featured=&language=&sort=rating|year|title
router.get("/", async (req, res) => {
  try {
    const { search, category, genre, type, featured, language, sort, limit } = req.query;
    const filter = {};
    if (search)   filter.title    = { $regex: String(search), $options: "i" };
    if (category) filter.category = category;
    if (genre)    filter.genre    = genre;
    if (type)     filter.type     = type;
    if (language) filter.language = language;
    if (featured !== undefined && featured !== "") filter.featured = featured === "true";

    const sortMap = {
      rating: { rating: -1 },
      year: { year: -1 },
      title: { title: 1 },
    };
    const query = Movie.find(filter).sort(sortMap[sort] || { createdAt: -1 });
    const max = Math.min(Math.max(parseInt(limit, 10) || 0, 0), 500);
    const movies = max ? await query.limit(max) : await query;
    res.json({ ok: true, movies, total: movies.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/movies/:id
router.get("/:id", async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.status(404).json({ error: "Movie not found." });
    res.json({ ok: true, movie });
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
    const movie = await Movie.create(data);
    res.status(201).json({ ok: true, movie });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/movies/:id (admin session required)
router.put("/:id", requireAdmin, async (req, res) => {
  try {
    const { error, data } = sanitizeMovie(req.body || {}, { partial: true });
    if (error) return res.status(400).json({ error });
    const movie = await Movie.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
    if (!movie) return res.status(404).json({ error: "Movie not found." });
    res.json({ ok: true, movie });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/movies/:id (admin session required)
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const movie = await Movie.findByIdAndDelete(req.params.id);
    if (!movie) return res.status(404).json({ error: "Movie not found." });
    res.json({ ok: true, message: "Movie deleted." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
