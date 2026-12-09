/**
 * FlixStream seed script.
 *
 * Run from the server/ directory:  npm run seed
 *
 * - Upserts categories + the 3 subscription plans (matching the UI prices).
 * - Creates/updates the admin account from ADMIN_NAME / ADMIN_EMAIL /
 *   ADMIN_PASSWORD in server/.env. This is the ONLY way an admin account
 *   is created — public registration always creates role "user".
 * - Upserts the movie catalog from the frontend's shared data file
 *   (src/shared/data/movies.js) so admin CRUD operates on the same titles
 *   shown in the storefront.
 *
 * Safe to re-run: everything is upserted by natural key.
 */
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");

require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env") });

const mongoose = require("mongoose");
const { connectDatabase } = require("../config/database");
const User = require("../models/User");
const Movie = require("../models/Movie");
const Category = require("../models/Category");
const Subscription = require("../models/Subscription");

const slugify = (s) =>
  String(s || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const CATEGORIES = [
  ["Action", "⚡", "#e50914"], ["Adventure", "🗺️", "#f5a623"], ["Animation", "🎨", "#1a6ef5"],
  ["Comedy", "😂", "#f5a623"], ["Crime", "🕵️", "#9333ea"], ["Documentary", "🎥", "#06b6d4"],
  ["Drama", "🎭", "#e50914"], ["Fantasy", "🧙", "#9333ea"], ["History", "📜", "#f5a623"],
  ["Horror", "👻", "#e50914"], ["Mystery", "🔍", "#06b6d4"], ["Romance", "💕", "#e50914"],
  ["Sci-Fi", "🚀", "#1a6ef5"], ["Superhero", "🦸", "#e50914"], ["Thriller", "🔪", "#9333ea"],
  ["War", "⚔️", "#f5a623"],
];

// AI cover art in server/uploads/categories/<slug>.<ext> (extension varies
// by image format), served at /uploads/categories/…
const CATEGORY_IMAGE_DIR = path.join(__dirname, "..", "..", "uploads", "categories");
function categoryImage(slug) {
  try {
    const file = fs.readdirSync(CATEGORY_IMAGE_DIR)
      .find((f) => f.replace(/\.[^.]+$/, "").toLowerCase() === slug);
    return file ? `/uploads/categories/${file}` : "";
  } catch {
    return "";
  }
}

/* Shared feature matrix — every plan lists the same 12 rows in the same
   order (check / cross per plan) so the pricing grid lines up. */
const FEATURE_ROWS = [
  { label: "HD quality (720p)",         basic: true,  standard: true,  premium: true  },
  { label: "Full HD (1080p)",           basic: false, standard: true,  premium: true  },
  { label: "4K Ultra HD + HDR",         basic: false, standard: false, premium: true  },
  { label: "Dolby Atmos audio",         basic: false, standard: false, premium: true  },
  { label: "Ad-free experience",        basic: false, standard: true,  premium: true  },
  { basic: "1 screen at a time",  standard: "2 screens at a time", premium: "4 screens at a time" },
  { basic: "10 GB downloads",     standard: "25 GB downloads",     premium: "Unlimited downloads" },
  { label: "All devices",               basic: true,  standard: true,  premium: true  },
  { label: "Chromecast & AirPlay",      basic: false, standard: true,  premium: true  },
  { label: "Early access to content",   basic: false, standard: false, premium: true  },
  { label: "Priority support",          basic: false, standard: false, premium: true  },
  { label: "Cancel anytime",            basic: true,  standard: true,  premium: true  },
];

const planFeatures = (slug) =>
  FEATURE_ROWS.map((row) => {
    if (row.label) return { text: row.label, included: Boolean(row[slug]) };
    const text = row[slug]; // per-plan text rows (screens / downloads)
    return { text, included: true };
  });

const PLANS = [
  {
    name: "Basic", slug: "basic", price: 149, annualPrice: 99, color: "#f5a623", icon: "🎬",
    description: "Standard quality · 1 device · Basic movie access",
    maxScreens: 1, quality: "HD", isPopular: false,
    features: planFeatures("basic"),
  },
  {
    name: "Standard", slug: "standard", price: 499, annualPrice: 349, color: "#1a6ef5", icon: "📺",
    description: "Full HD · 2 devices · Extended movie library",
    maxScreens: 2, quality: "Full HD", isPopular: false,
    features: planFeatures("standard"),
  },
  {
    name: "Premium", slug: "premium", price: 699, annualPrice: 499, color: "#21d07a", icon: "👑",
    description: "4K quality · 4 devices · Premium access · Ad-free",
    maxScreens: 4, quality: "4K + HDR", isPopular: true,
    features: planFeatures("premium"),
  },
];

async function seedCategories() {
  for (const [name, icon, color] of CATEGORIES) {
    const slug = slugify(name);
    const $set = { name, icon, color, isActive: true };
    const image = categoryImage(slug);
    if (image) $set.image = image; // only when cover art exists on disk
    await Category.findOneAndUpdate({ slug }, { $set }, { upsert: true });
  }
  console.log(`Categories: ${CATEGORIES.length} upserted`);
}

async function seedPlans() {
  for (const plan of PLANS) {
    await Subscription.findOneAndUpdate(
      { slug: plan.slug },
      { $set: { ...plan, currency: "INR", isActive: true } },
      { upsert: true }
    );
  }
  console.log(`Subscription plans: ${PLANS.length} upserted`);
}

async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  const name = (process.env.ADMIN_NAME || "Admin").trim() || "Admin";
  if (!email) {
    console.warn("Admin seed skipped: ADMIN_EMAIL is not set in server/.env");
    return;
  }
  let admin = await User.findOne({ email });
  if (!admin) {
    if (!password) {
      console.warn("Admin seed skipped: ADMIN_PASSWORD is not set and no admin exists yet.");
      return;
    }
    admin = new User({ name, email, password, phone: "", role: "admin", plan: "premium" });
  } else {
    admin.name = name;
    admin.role = "admin";
    admin.plan = "premium";
    admin.isBlocked = false;
    if (password) admin.password = password;
  }
  if (!admin.avatar) admin.avatar = "avatar-admin";
  await admin.save(); // pre-save hook hashes the password
  console.log(`Admin account ready: ${email}`);
}

async function seedMovies() {
  const dataPath = path.join(__dirname, "..", "..", "..", "src", "shared", "data", "movies.js");
  const mod = await import(pathToFileURL(dataPath).href);
  const list = mod.movies || [];

  // Optional trailer map produced by `npm run trailers -- --write-seed`.
  // Keeps a fresh database seeded with the trailers already fetched from TMDB.
  const trailerMap = new Map();
  try {
    const raw = fs.readFileSync(path.join(__dirname, "trailers.json"), "utf8");
    for (const entry of JSON.parse(raw)) {
      if (entry && entry.title && entry.trailerUrl) {
        trailerMap.set(String(entry.title).trim().toLowerCase(), entry.trailerUrl);
      }
    }
  } catch {
    /* no trailer map yet */
  }

  let count = 0;
  for (const m of list) {
    const doc = {
      title: m.title,
      description: m.description || "",
      poster: m.poster || "",
      backdrop: m.backdrop || "",
      category: (m.genre && m.genre[0]) || m.category || "Action",
      genre: m.genre || [],
      year: m.year || 2024,
      language: m.language || "English",
      duration: m.duration || "",
      rating: m.rating || 0,
      type: m.type === "tv" ? "tv" : "movie",
      featured: Boolean(m.featured),
      director: m.director || "",
      platform: m.platform || "",
      cast: (m.cast || []).map((c) =>
        typeof c === "string" ? { name: c, role: "", photo: "" } : { name: c.name, role: c.role || "", photo: c.photo || "" }
      ),
    };

    // Never clear a trailer already enriched in the database: only set it
    // when the static data or the TMDB trailer map provides one.
    const seedTrailer =
      m.trailerUrl ||
      trailerMap.get(String(m.title || "").trim().toLowerCase()) ||
      "";
    const update = { $set: doc };
    if (seedTrailer) update.$set.trailerUrl = seedTrailer;

    await Movie.findOneAndUpdate({ title: doc.title }, update, { upsert: true });
    count++;
  }
  console.log(`Movies: ${count} upserted (${trailerMap.size} seed trailers available)`);
}

async function main() {
  await connectDatabase();
  console.log("MongoDB connected — seeding FlixStream…");
  await seedCategories();
  await seedPlans();
  await seedAdmin();
  await seedMovies();
  console.log("Seed complete.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
