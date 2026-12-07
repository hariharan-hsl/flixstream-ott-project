const express = require("express");
const router  = express.Router();
const User    = require("../models/User");
const Payment = require("../models/Payment");
const { requireAdmin } = require("../middleware/auth");
const { isValidEmail, pick } = require("../utils/validate");

const PLANS = ["basic", "standard", "premium"];
const ROLES = ["user", "admin"];

// All routes here require a real admin session (no client-supplied roles).

// GET /api/users?search=&plan=&role=&status=active|blocked
router.get("/", requireAdmin, async (req, res) => {
  try {
    const { search, plan, role, status } = req.query;
    const filter = {};
    if (search) {
      const rx = { $regex: String(search), $options: "i" };
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    }
    if (plan && PLANS.includes(plan)) filter.plan = plan;
    if (role && ROLES.includes(role)) filter.role = role;
    if (status === "blocked") filter.isBlocked = true;
    if (status === "active") filter.isBlocked = false;
    const users = await User.find(filter).select("-password").sort({ createdAt: -1 });
    res.json({ ok: true, users, total: users.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/:id (admin) — includes the user's recent payments
router.get("/:id", requireAdmin, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) return res.status(404).json({ error: "User not found." });
    const payments = await Payment.find({ userId: user._id }).sort({ createdAt: -1 }).limit(20);
    res.json({ ok: true, user, payments });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/users/:id (admin) — whitelisted fields only; password never editable here
router.put("/:id", requireAdmin, async (req, res) => {
  try {
    const updates = pick(req.body || {}, ["name", "email", "phone", "plan", "role", "isBlocked", "avatar"]);

    if (updates.plan !== undefined && !PLANS.includes(updates.plan)) {
      return res.status(400).json({ error: "Invalid plan." });
    }
    if (updates.role !== undefined && !ROLES.includes(updates.role)) {
      return res.status(400).json({ error: "Invalid role." });
    }
    if (updates.email !== undefined) {
      if (!isValidEmail(updates.email)) return res.status(400).json({ error: "Enter a valid email address." });
      updates.email = String(updates.email).trim().toLowerCase();
      const clash = await User.findOne({ email: updates.email, _id: { $ne: req.params.id } });
      if (clash) return res.status(409).json({ error: "This email is already registered." });
    }

    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ error: "User not found." });

    const isSelf = String(target._id) === String(req.currentUser._id);
    if (isSelf && updates.isBlocked === true) {
      return res.status(400).json({ error: "You cannot block your own account." });
    }
    if (isSelf && updates.role !== undefined && updates.role !== "admin") {
      return res.status(400).json({ error: "You cannot demote your own account." });
    }
    if (target.role === "admin" && (updates.role === "user" || updates.isBlocked === true)) {
      const adminCount = await User.countDocuments({ role: "admin", isBlocked: false });
      if (adminCount <= 1) return res.status(400).json({ error: "Cannot remove the last active admin." });
    }

    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true }).select("-password");
    res.json({ ok: true, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/users/:id (admin)
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    if (String(req.params.id) === String(req.currentUser._id)) {
      return res.status(400).json({ error: "You cannot delete your own account." });
    }
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ error: "User not found." });
    if (target.role === "admin") {
      const adminCount = await User.countDocuments({ role: "admin" });
      if (adminCount <= 1) return res.status(400).json({ error: "Cannot delete the last admin account." });
    }
    await User.findByIdAndDelete(req.params.id);
    res.json({ ok: true, message: "User deleted." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
