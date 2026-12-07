const express      = require("express");
const router       = express.Router();
const Subscription = require("../models/Subscription");
const { requireAdmin } = require("../middleware/auth");
const { pick } = require("../utils/validate");

const ALLOWED = ["name", "slug", "price", "annualPrice", "currency", "color", "icon", "description", "features", "maxScreens", "quality", "isActive", "isPopular"];

function slugify(name, given) {
  const base = given ? String(given) : String(name || "");
  return base.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// GET /api/subscriptions — guests see active plans; admins see all.
router.get("/", async (req, res) => {
  try {
    const filter = req.currentUser && req.currentUser.role === "admin" ? {} : { isActive: true };
    const subs = await Subscription.find(filter).sort({ price: 1 });
    res.json({ ok: true, subscriptions: subs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/subscriptions (admin)
router.post("/", requireAdmin, async (req, res) => {
  try {
    const data = pick(req.body || {}, ALLOWED);
    if (!data.name || !String(data.name).trim()) return res.status(400).json({ error: "Plan name is required." });
    data.slug = slugify(data.name, data.slug);
    if (!data.slug) return res.status(400).json({ error: "Plan slug is required." });
    data.price = Number(data.price) || 0;
    data.annualPrice = Number(data.annualPrice) || 0;
    if (data.price < 0 || data.annualPrice < 0) return res.status(400).json({ error: "Prices cannot be negative." });
    const sub = await Subscription.create(data);
    res.status(201).json({ ok: true, subscription: sub });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: "A plan with this slug already exists." });
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/subscriptions/:id (admin)
router.put("/:id", requireAdmin, async (req, res) => {
  try {
    const data = pick(req.body || {}, ALLOWED);
    if (data.name || data.slug) data.slug = slugify(data.name, data.slug);
    if (data.price !== undefined) data.price = Number(data.price) || 0;
    if (data.annualPrice !== undefined) data.annualPrice = Number(data.annualPrice) || 0;
    const sub = await Subscription.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
    if (!sub) return res.status(404).json({ error: "Subscription not found." });
    res.json({ ok: true, subscription: sub });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: "A plan with this slug already exists." });
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/subscriptions/:id (admin)
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const sub = await Subscription.findByIdAndDelete(req.params.id);
    if (!sub) return res.status(404).json({ error: "Subscription not found." });
    res.json({ ok: true, message: "Subscription deleted." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
