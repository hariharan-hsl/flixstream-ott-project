const mongoose = require("mongoose");

/**
 * Hybrid catalog movie.
 *
 * The original catalog fields are unchanged. Commercial OTT fields are
 * additive and optional, so every existing document (and the live API at
 * https://flixstream-ott-project.onrender.com/api/movies) keeps working.
 *
 * Existing records simply have no `publication` / `source` metadata. The
 * visibility helper treats a missing publication status as "published" so
 * nothing already on the platform disappears. Externally discovered titles
 * are always created with publication.status = "pending_review".
 */
const movieSchema = new mongoose.Schema({
  // ── Existing catalog fields (unchanged) ──────────────────
  title:       { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  poster:      { type: String, default: "" },
  backdrop:    { type: String, default: "" },
  trailerUrl:  { type: String, default: "" },
  category:    { type: String, default: "Action" },
  year:        { type: Number, default: 2024, min: 1900, max: 2035 },
  language:    { type: String, default: "English" },
  duration:    { type: String, default: "" },
  rating:      { type: Number, default: 0, min: 0, max: 10 },
  type:        { type: String, enum: ["movie", "tv"], default: "movie" },
  featured:    { type: Boolean, default: false },
  director:    { type: String, default: "" },
  platform:    { type: String, default: "" },
  cast:        [{ name: String, role: String, photo: String }],
  genre:       [String],

  // ── Hybrid catalog: where the record came from ───────────
  catalogOrigin: {
    type: String,
    enum: ["existing", "external"],
    default: "existing",
  },
  source: {
    // manual | tmdb | wikimedia | internet-archive
    provider:       { type: String, default: "manual" },
    externalId:     { type: String, default: "" },
    sourceUrl:      { type: String, default: "" },
    // Human-readable record of where the metadata came from.
    metadataSource: { type: String, default: "" },
    attribution:    { type: String, default: "" },
    discoveredAt:   { type: Date, default: null },
    importedAt:     { type: Date, default: null },
  },

  // ── License / rights record ─────────────────────────────
  license: {
    name:                 { type: String, default: "" },
    url:                  { type: String, default: "" },
    commercialUseAllowed: { type: Boolean, default: false },
    requiresAttribution:  { type: Boolean, default: false },
    shareAlike:           { type: Boolean, default: false },
    attribution:          { type: String, default: "" },
    // unknown | metadata-only | needs_review | verified | rejected
    status:               { type: String, default: "unknown" },
    verifiedBy:           { type: String, default: "" },
    verifiedAt:           { type: Date, default: null },
    notes:                { type: String, default: "" },
  },

  // ── Video source / playback ─────────────────────────────
  video: {
    playbackUrl:     { type: String, default: "" },  // progressive MP4/WebM
    hlsUrl:          { type: String, default: "" },  // HLS manifest
    format:          { type: String, enum: ["mp4", "hls", "none"], default: "none" },
    mimeType:        { type: String, default: "" },
    // manual | external | wikimedia | internet-archive | cloudinary | mux
    hostingProvider: { type: String, default: "" },
    // True only when the file sits on the platform's authorized cloud host.
    hostedByUs:      { type: Boolean, default: false },
    available:       { type: Boolean, default: false },
    testedAt:        { type: Date, default: null },
    testStatus:      { type: String, enum: ["untested", "passed", "failed"], default: "untested" },
    testMessage:     { type: String, default: "" },
  },

  // ── Publication gate (5 rules from the brief) ───────────
  verification: {
    metadataSourceRecorded:    { type: Boolean, default: false },
    videoSourceVerified:       { type: Boolean, default: false },
    commercialRightsConfirmed: { type: Boolean, default: false },
    licenseRequirementsSatisfied: { type: Boolean, default: false },
    playbackTested:            { type: Boolean, default: false },
    rightsEvidenceUrl:         { type: String, default: "" },
    verifiedBy:                { type: String, default: "" },
    verifiedAt:                { type: Date, default: null },
    notes:                     { type: String, default: "" },
  },
  publication: {
    // published | pending_review | rejected | unavailable
    // "published" default preserves the existing admin Add Movie flow.
    status:          { type: String, default: "published" },
    publishedAt:     { type: Date, default: null },
    publishedBy:     { type: String, default: "" },
    rejectionReason: { type: String, default: "" },
  },

  // Deduplication fingerprint (sparse unique). Only external imports set
  // this, so the existing catalog and manual admin additions are never
  // affected. No default: documents without the field are skipped by the
  // sparse index instead of colliding on an empty string.
  dedupeKey: { type: String },
}, { timestamps: true });

// Sparse unique index: existing documents without a key are unaffected.
movieSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });
movieSchema.index({ catalogOrigin: 1, "publication.status": 1 });
movieSchema.index({ "source.provider": 1, "source.externalId": 1 });

module.exports = mongoose.model("Movie", movieSchema);
