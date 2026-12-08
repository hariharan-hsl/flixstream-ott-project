const express = require("express");
const router  = express.Router();
const User    = require("../models/User");
const { requireAuth, establishSession, destroySession } = require("../middleware/auth");
const { isValidEmail } = require("../utils/validate");

const MIN_PASSWORD = 8;
const DEFAULT_AVATAR = "avatar-neutral";
const ALLOWED_AVATARS = new Set([
  DEFAULT_AVATAR,
  "avatar-girl-maya",
  "avatar-girl-luna",
  "avatar-boy-aarav",
  "avatar-boy-kai",
]);

function sessionUser(req) {
  // req.currentUser is a Mongoose doc loaded without the password field.
  const obj = req.currentUser.toSafeObject ? req.currentUser.toSafeObject() : req.currentUser;
  return obj;
}

// POST /api/auth/register — public signup can NEVER create an admin,
// and any plan chosen in the UI is NOT granted here: paid plans are
// activated only after Razorpay verification (routes/payments.js).
router.post("/register", async (req, res) => {
  try {
    const { name, email, phone, password, confirmPassword, avatar } = req.body || {};
    if (!name || !String(name).trim()) return res.status(400).json({ error: "Full name is required." });
    if (!email || !isValidEmail(email)) return res.status(400).json({ error: "A valid email is required." });
    if (!password || String(password).length < MIN_PASSWORD) {
      return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD} characters.` });
    }
    if (confirmPassword !== undefined && confirmPassword !== password) {
      return res.status(400).json({ error: "Passwords do not match." });
    }
    if (avatar !== undefined && !ALLOWED_AVATARS.has(avatar)) {
      return res.status(400).json({ error: "Choose a valid profile avatar." });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const exists = await User.findOne({ email: cleanEmail });
    if (exists) return res.status(409).json({ error: "An account with this email already exists." });

    const user = await User.create({
      name: String(name).trim(),
      email: cleanEmail,
      phone: phone ? String(phone).trim() : "",
      password: String(password),
      role: "user",
      plan: "basic",
      avatar: avatar || DEFAULT_AVATAR,
      subscriptionStatus: "none",
    });

    establishSession(req, user, false, (err) => {
      if (err) return res.status(500).json({ error: "Could not start session." });
      res.status(201).json({ ok: true, user: user.toSafeObject() });
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password, remember } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: "Email and password are required." });
    if (!isValidEmail(email)) return res.status(400).json({ error: "Enter a valid email address." });

    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (!user) return res.status(401).json({ error: "No account found with this email." });
    if (user.isBlocked) return res.status(403).json({ error: "Your account has been blocked." });

    const match = await user.matchPassword(String(password));
    if (!match) return res.status(401).json({ error: "Incorrect password." });

    establishSession(req, user, !!remember, (err) => {
      if (err) return res.status(500).json({ error: "Could not start session." });
      res.json({ ok: true, user: user.toSafeObject() });
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/logout
router.post("/logout", (req, res) => {
  destroySession(req, res, () => res.json({ ok: true, message: "Signed out." }));
});

// GET /api/auth/me — session check (cookie only, no ids from client)
router.get("/me", requireAuth, (req, res) => {
  res.json({ ok: true, user: sessionUser(req) });
});

// PUT /api/auth/me — update own name / phone / email
router.put("/me", requireAuth, async (req, res) => {
  try {
    const { name, phone, email } = req.body || {};
    const updates = {};
    if (name !== undefined) {
      if (!String(name).trim()) return res.status(400).json({ error: "Full name is required." });
      updates.name = String(name).trim();
    }
    if (phone !== undefined) updates.phone = String(phone).trim();
    if (email !== undefined) {
      if (!isValidEmail(email)) return res.status(400).json({ error: "Enter a valid email address." });
      const clean = String(email).trim().toLowerCase();
      const clash = await User.findOne({ email: clean, _id: { $ne: req.currentUser._id } });
      if (clash) return res.status(409).json({ error: "This email is already registered." });
      updates.email = clean;
    }
    const user = await User.findByIdAndUpdate(req.currentUser._id, updates, { new: true, runValidators: true });
    res.json({ ok: true, user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/change-password
router.post("/change-password", requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) return res.status(400).json({ error: "Current and new password are required." });
    if (String(newPassword).length < MIN_PASSWORD) {
      return res.status(400).json({ error: `New password must be at least ${MIN_PASSWORD} characters.` });
    }
    const user = await User.findById(req.currentUser._id);
    const match = await user.matchPassword(String(currentPassword));
    if (!match) return res.status(401).json({ error: "Current password is incorrect." });
    user.password = String(newPassword); // hashed by pre-save hook
    await user.save();
    res.json({ ok: true, message: "Password changed successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/forgot-password — always responds the same way so we
// never reveal whether an email is registered. (No mailer is configured;
// wire an email provider here in production.)
router.post("/forgot-password", async (req, res) => {
  const { email } = req.body || {};
  if (!email || !isValidEmail(email)) return res.status(400).json({ error: "Enter a valid email address." });
  res.json({ ok: true, message: "If an account exists for this email, a reset link will be sent." });
});

module.exports = router;
