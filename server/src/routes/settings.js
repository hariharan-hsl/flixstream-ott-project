const express = require("express");
const router  = express.Router();
const Setting = require("../models/Setting");
const { requireAdmin } = require("../middleware/auth");

// GET /api/settings (admin) — site configuration key/value store
router.get("/", requireAdmin, async (req, res) => {
  try {
    const doc = await Setting.findOne({ key: "site" });
    res.json({ ok: true, settings: doc ? doc.value : {} });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/settings (admin)
router.put("/", requireAdmin, async (req, res) => {
  try {
    const value = req.body && typeof req.body === "object" ? req.body : {};
    const allowed = ["siteName", "tagline", "supportEmail", "maxDevices", "trialDays", "maintenanceMode"];
    const clean = {};
    for (const k of allowed) if (k in value) clean[k] = value[k];
    const doc = await Setting.findOneAndUpdate(
      { key: "site" },
      { $set: { value: clean } },
      { upsert: true, new: true }
    );
    res.json({ ok: true, settings: doc.value });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
