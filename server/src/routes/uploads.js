const express = require("express");
const router  = express.Router();
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const Movie = require("../models/Movie");
const { requireAdmin } = require("../middleware/auth");
const { getStatus, hostFromUrl, hostFile } = require("../services/videoHosting");
const { toAdminMovie } = require("../utils/movieVisibility");

const uploadDir = path.join(__dirname, "..", "..", "uploads");
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase().replace(/[^a-z0-9.]/g, "") || ".jpg";
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    if (/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) cb(null, true);
    else cb(new Error("Only JPG, PNG, WebP or GIF images are allowed."));
  },
});

/* ── Authorized cloud video hosting ───────────────────────── */

const videoStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase().replace(/[^a-z0-9.]/g, "") || ".mp4";
    cb(null, `video-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
  },
});

const videoUpload = multer({
  storage: videoStorage,
  limits: { fileSize: 400 * 1024 * 1024 }, // 400 MB
  fileFilter: (req, file, cb) => {
    if (/^video\//.test(file.mimetype) || /octet-stream/.test(file.mimetype)) cb(null, true);
    else cb(new Error("Upload a video file (MP4, WebM, MOV)."));
  },
});

async function attachHostedVideo(movieId, result, req) {
  if (!movieId) return null;
  const movie = await Movie.findById(movieId);
  if (!movie) return null;
  movie.video = {
    ...(movie.video?.toObject ? movie.video.toObject() : movie.video || {}),
    playbackUrl: result.playbackUrl || "",
    hlsUrl: result.hlsUrl || "",
    format: result.hlsUrl ? "hls" : "mp4",
    hostingProvider: result.provider || "cloudinary",
    hostedByUs: true,
    available: false,
    testStatus: "untested",
    testMessage: `Copied to authorized hosting (${result.provider}). Run the playback test before publishing.`,
    testedAt: null,
  };
  movie.verification = {
    ...(movie.verification?.toObject ? movie.verification.toObject() : movie.verification || {}),
    videoSourceVerified: false,
    playbackTested: false,
  };
  await movie.save();
  return movie;
}

// GET /api/uploads/video/status — hosting readiness for the admin UI
router.get("/video/status", requireAdmin, (req, res) => {
  res.json({ ok: true, hosting: getStatus() });
});

// POST /api/uploads/video — admin-only video file → authorized cloud host
router.post("/video", requireAdmin, (req, res) => {
  videoUpload.single("video")(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: "No video file received." });

    try {
      const result = await hostFile(req.file.path, req.file.originalname, {
        title: req.body?.title || "",
      });
      const movie = await attachHostedVideo(req.body?.movieId, result, req);
      res.status(201).json({
        ok: true,
        hosted: result,
        movie: movie ? toAdminMovie(movie) : null,
        message: "Video uploaded to authorized hosting. Run the playback test before publishing.",
      });
    } catch (uploadErr) {
      res.status(uploadErr.statusCode || 502).json({ error: uploadErr.message });
    } finally {
      fs.promises.unlink(req.file.path).catch(() => {});
    }
  });
});

// POST /api/uploads/video/remote — copy an authorized URL to cloud hosting
router.post("/video/remote", requireAdmin, async (req, res) => {
  try {
    const url = String(req.body?.url || "").trim();
    if (!url) return res.status(400).json({ error: "A video URL is required." });
    const result = await hostFromUrl(url, { title: req.body?.title || "" });
    const movie = await attachHostedVideo(req.body?.movieId, result, req);
    res.status(201).json({
      ok: true,
      hosted: result,
      movie: movie ? toAdminMovie(movie) : null,
      message: "Video copied to authorized hosting. Run the playback test before publishing.",
    });
  } catch (err) {
    res.status(err.statusCode || 502).json({ error: err.message });
  }
});

// POST /api/uploads — admin-only poster/banner upload.
// Returns a URL like /uploads/<file> which can be stored on the movie.
router.post("/", requireAdmin, (req, res) => {
  upload.single("image")(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: "No image file received." });
    res.status(201).json({ ok: true, url: `/uploads/${req.file.filename}`, filename: req.file.filename });
  });
});

module.exports = router;
