const express  = require("express");
const router   = express.Router();
const Category = require("../models/Category");
const { requireAdmin } = require("../middleware/auth");
const { pick } = require("../utils/validate");

function slugify(name) {
  return String(name || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// GET /api/categories — active categories (public)
router.get("/", async (req, res) => {
  try {
    const cats = await Category.find({ isActive: true }).sort({ name: 1 });
    res.json({ ok: true, categories: cats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/categories/all (admin – including inactive)
router.get("/all", requireAdmin, async (req, res) => {
  try {
    const cats = await Category.find().sort({ name: 1 });
    res.json({ ok: true, categories: cats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/categories (admin)
router.post("/", requireAdmin, async (req, res) => {
  try {
    const data = pick(req.body || {}, ["name", "description", "icon", "color", "image", "isActive"]);
    if (!data.name || !String(data.name).trim()) return res.status(400).json({ error: "Category name is required." });
    data.slug = slugify(data.name);
    const cat = await Category.create(data);
    res.status(201).json({ ok: true, category: cat });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: "This category already exists." });
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/categories/:id (admin)
router.put("/:id", requireAdmin, async (req, res) => {
  try {
    const data = pick(req.body || {}, ["name", "description", "icon", "color", "image", "isActive"]);
    if (data.name) data.slug = slugify(data.name);
    const cat = await Category.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
    if (!cat) return res.status(404).json({ error: "Category not found." });
    res.json({ ok: true, category: cat });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: "This category already exists." });
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/categories/:id (admin)
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const cat = await Category.findByIdAndDelete(req.params.id);
    if (!cat) return res.status(404).json({ error: "Category not found." });
    res.json({ ok: true, message: "Category deleted." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
