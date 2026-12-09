const express  = require("express");
const cors     = require("cors");
const session  = require("express-session");
const connectMongo = require("connect-mongo");
const MongoStore = connectMongo.default || connectMongo.MongoStore || connectMongo;
const path     = require("path");
require("dotenv").config();

const { loadSessionUser, requireAdmin } = require("./middleware/auth");
const { getKeyId } = require("./services/razorpay");

const app = express();
const isProd = process.env.NODE_ENV === "production";

if (isProd && !process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET must be set in production.");
}

// ── Middleware ──────────────────────────────────────────────
app.set("trust proxy", isProd ? 1 : 0);
app.use(cors({
  origin: [
    process.env.CLIENT_URL || "http://localhost:5173",
    "http://localhost:5174",
    "https://flixstream-zeta.vercel.app",
  ],
  credentials: true,
}));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// ── Server-side sessions (MongoDB-backed, httpOnly cookie) ──
app.use(session({
  name: "connect.sid",
  secret: process.env.SESSION_SECRET || "dev-only-insecure-secret-change-me",
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI,
    collectionName: "sessions",
    ttl: 7 * 24 * 60 * 60, // 7 days
    touchAfter: 24 * 3600,
  }),
  cookie: {
    httpOnly: true,
    // Secure cookies require HTTPS; enabled automatically in production.
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: 24 * 60 * 60 * 1000, // extended on login when "remember me" is set
  },
}));

// Uploaded poster/banner images (admin uploads only)
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

// Resolve req.currentUser from the session (if any)
app.use(loadSessionUser);

// ── Routes ──────────────────────────────────────────────────
app.use("/api/auth",          require("./routes/auth"));
app.use("/api/movies",        require("./routes/movies"));
app.use("/api/discovery",     require("./routes/discovery"));
app.use("/api/stream",        require("./routes/stream"));
app.use("/api/users",         require("./routes/users"));
app.use("/api/subscriptions", require("./routes/subscriptions"));
app.use("/api/payments",      require("./routes/payments"));
app.use("/api/categories",    require("./routes/categories"));
app.use("/api/settings",      require("./routes/settings"));
app.use("/api/uploads",       require("./routes/uploads"));

// ── Dashboard Stats Route (admin session required, all values from MongoDB)
app.get("/api/stats", requireAdmin, async (req, res) => {
  try {
    const User     = require("./models/User");
    const Movie    = require("./models/Movie");
    const Payment  = require("./models/Payment");
    const Category = require("./models/Category");

    const now = new Date();
    const activeSubFilter = { subscriptionStatus: "active", subscriptionExpiresAt: { $gt: now } };

    const [totalUsers, totalMovies, totalCategories, payments, premiumUsers, standardUsers, basicUsers, failedPayments] =
      await Promise.all([
        User.countDocuments(),
        Movie.countDocuments(),
        Category.countDocuments(),
        Payment.find({ status: "success" }),
        User.countDocuments({ ...activeSubFilter, plan: "premium" }),
        User.countDocuments({ ...activeSubFilter, plan: "standard" }),
        User.countDocuments({ ...activeSubFilter, plan: "basic" }),
        Payment.countDocuments({ status: "failed" }),
      ]);

    const totalRevenue = payments.reduce((s, p) => s + (p.amount || 0), 0);
    const recentUsers    = await User.find().select("-password").sort({ createdAt: -1 }).limit(5);
    const recentMovies   = await Movie.find().sort({ createdAt: -1 }).limit(5);
    const recentPayments = await Payment.find({ status: "success" }).sort({ createdAt: -1 }).limit(10);

    // Monthly analytics for charts (last 12 months, real MongoDB data).
    // subscribers = DISTINCT users with a successful payment that month
    // (renewals/upgrades by the same user count once); cumulative counts
    // every distinct paying user up to that month-end.
    const allUsers = await User.find().select("createdAt");
    const sortedPayments = [...payments].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    const seenSubscribers = new Set();
    let payPtr = 0;
    const monthlyData = [];
    for (let i = 11; i >= 0; i--) {
      const base = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = base.getFullYear();
      const month = base.getMonth();
      const nextMonthStart = new Date(year, month + 1, 1);
      const inMonth = (d) => { const x = new Date(d); return x.getFullYear() === year && x.getMonth() === month; };
      const monthPayments = payments.filter((p) => inMonth(p.createdAt));
      while (payPtr < sortedPayments.length && new Date(sortedPayments[payPtr].createdAt) < nextMonthStart) {
        seenSubscribers.add(String(sortedPayments[payPtr].userId));
        payPtr++;
      }
      const short = base.toLocaleString("default", { month: "short" }).replace("Sept", "Sep");
      const distinctSubs = new Set(monthPayments.map((p) => String(p.userId))).size;
      monthlyData.push({
        month: short,
        label: `${short} ${year}`,
        year,
        revenue: monthPayments.reduce((s, p) => s + (p.amount || 0), 0),
        transactions: monthPayments.length,
        subscribers: distinctSubs,          // kept for stat-card compatibility
        newSubscribers: distinctSubs,
        cumulativeSubscribers: seenSubscribers.size,
        newUsers: allUsers.filter((u) => inMonth(u.createdAt)).length,
      });
    }

    res.json({
      ok: true,
      stats: {
        totalUsers, totalMovies, totalCategories, totalRevenue,
        premiumUsers, standardUsers, basicUsers, failedPayments,
        activeSubscriptions: premiumUsers + standardUsers + basicUsers,
      },
      recentUsers, recentMovies, recentPayments, monthlyData,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Health check ────────────────────────────────────────────
app.get("/api/health", (req, res) => res.json({
  ok: true,
  message: "FlixStream API running",
  razorpayConfigured: Boolean(getKeyId() && process.env.RAZORPAY_KEY_SECRET),
}));

// ── 404 + error handler ─────────────────────────────────────
app.use("/api", (req, res) => res.status(404).json({ error: "API route not found." }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.statusCode || 500).json({ error: err.message || "Server error." });
});

module.exports = app;
