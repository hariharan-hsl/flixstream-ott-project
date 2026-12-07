const User = require("../models/User");

/**
 * Server-side session authentication (express-session + MongoDB store).
 * No tokens are issued: the browser only holds an httpOnly session cookie,
 * and the user record is loaded from MongoDB on every request.
 */
async function loadSessionUser(req, res, next) {
  try {
    req.currentUser = null;
    const userId = req.session && req.session.userId;
    if (!userId) return next();

    const user = await User.findById(userId).select("-password");

    // Lazily expire paid subscriptions whose period has ended.
    if (
      user &&
      user.role !== "admin" &&
      user.subscriptionStatus === "active" &&
      user.subscriptionExpiresAt &&
      user.subscriptionExpiresAt.getTime() < Date.now()
    ) {
      await User.updateOne(
        { _id: user._id },
        { $set: { plan: "basic", subscriptionStatus: "expired" } }
      );
      user.plan = "basic";
      user.subscriptionStatus = "expired";
    }

    if (!user || user.isBlocked) {
      // Stale or blocked session — destroy it and continue as guest.
      if (req.session) req.session.destroy(() => {});
      return next();
    }
    req.currentUser = user;
    req.sessionUserId = String(user._id);
    next();
  } catch (err) {
    next(err);
  }
}

function requireAuth(req, res, next) {
  if (!req.currentUser) {
    return res.status(401).json({ error: "Please sign in to continue." });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.currentUser) {
    return res.status(401).json({ error: "Please sign in as an administrator." });
  }
  if (req.currentUser.role !== "admin") {
    return res.status(403).json({ error: "Admin access only." });
  }
  next();
}

// Login helper: rotate the session id first (prevents session fixation),
// then store only the user id server-side.
function establishSession(req, user, remember, cb) {
  req.session.regenerate((err) => {
    if (err) return cb(err);
    req.session.userId = String(user._id);
    req.session.role = user.role;
    const maxAge = remember ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    if (req.session.cookie) req.session.cookie.maxAge = maxAge;
    req.session.save(cb);
  });
}

function destroySession(req, res, cb) {
  if (!req.session) return cb && cb();
  req.session.destroy((err) => {
    res.clearCookie("connect.sid", { path: "/" });
    if (cb) cb(err);
  });
}

module.exports = { loadSessionUser, requireAuth, requireAdmin, establishSession, destroySession };
