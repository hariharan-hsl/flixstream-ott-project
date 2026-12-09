/**
 * Catalog visibility + publication-rule helpers.
 *
 * The platform is a hybrid catalog:
 *  - records that existed before external discovery have NO publication
 *    metadata and must stay visible (preserve existing records/API);
 *  - externally discovered titles are created as `pending_review` and can
 *    only become visible through the explicit, rule-checked publish flow.
 */

const EXTERNAL_PROVIDERS = new Set(["tmdb", "wikimedia", "internet-archive"]);

function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Mongo filter that matches published titles AND legacy titles. */
function publishedFilter() {
  return {
    $or: [
      { "publication.status": "published" },
      { "publication.status": { $exists: false } },
      { "publication.status": null },
    ],
  };
}

function isExternalMovie(movie) {
  if (!movie) return false;
  if (movie.catalogOrigin === "external") return true;
  const provider = movie.source && movie.source.provider;
  return EXTERNAL_PROVIDERS.has(provider);
}

function isPublished(movie) {
  const status = movie && movie.publication && movie.publication.status;
  return !status || status === "published";
}

function hasPlayableSource(movie) {
  const v = (movie && movie.video) || {};
  return Boolean(v.available && (v.playbackUrl || v.hlsUrl));
}

/**
 * Evaluate the five publication rules. These are the exact gates required
 * before any external title may stream on a paid platform.
 */
function evaluatePublicationChecks(movie) {
  const source = (movie && movie.source) || {};
  const license = (movie && movie.license) || {};
  const verification = (movie && movie.verification) || {};
  const video = (movie && movie.video) || {};

  const metadataSourceRecorded = Boolean(
    source.provider &&
    (source.metadataSource || source.sourceUrl) &&
    source.provider !== "manual"
  );

  const videoSourceVerified = Boolean(
    verification.videoSourceVerified || video.testStatus === "passed"
  );

  const commercialRightsConfirmed = Boolean(
    verification.commercialRightsConfirmed && license.commercialUseAllowed
  );

  const attributionText = source.attribution || license.attribution || license.notes || "";
  const attributionSatisfied = !license.requiresAttribution || Boolean(String(attributionText).trim());

  const licenseRequirementsSatisfied = Boolean(
    verification.licenseRequirementsSatisfied &&
    license.commercialUseAllowed &&
    attributionSatisfied
  );

  const playbackTested = Boolean(
    verification.playbackTested || video.testStatus === "passed"
  );

  const checks = {
    metadataSourceRecorded,
    videoSourceVerified,
    commercialRightsConfirmed,
    licenseRequirementsSatisfied,
    playbackTested,
  };

  const labels = {
    metadataSourceRecorded: "Metadata source is recorded",
    videoSourceVerified: "Video source is verified",
    commercialRightsConfirmed: "Commercial distribution rights are confirmed",
    licenseRequirementsSatisfied: "License requirements are satisfied",
    playbackTested: "Video playback is tested",
  };

  const missing = Object.keys(checks)
    .filter((key) => !checks[key])
    .map((key) => labels[key]);

  return {
    checks,
    labels,
    missing,
    attributionSatisfied,
    canPublish: missing.length === 0,
  };
}

/**
 * Public serializer. Removes raw playback URLs so paid content can only be
 * reached through /api/movies/:id/playback + signed /api/stream URLs.
 */
function toPublicMovie(movie) {
  if (!movie) return movie;
  const obj = movie.toObject ? movie.toObject() : { ...movie };
  delete obj.dedupeKey;
  delete obj.__v;

  const video = obj.video || {};
  const playbackAvailable = Boolean(video.available && (video.playbackUrl || video.hlsUrl));

  obj.playbackAvailable = playbackAvailable;
  obj.videoFormat = playbackAvailable ? (video.format || "mp4") : "none";
  obj.video = { format: obj.videoFormat, available: playbackAvailable };

  // Never expose internal verification flags or signed URL material.
  delete obj.verification;

  if (obj.publication) {
    obj.publication = { status: obj.publication.status || "published" };
  }

  if (obj.license) {
    obj.license = {
      name: obj.license.name || "",
      url: obj.license.url || "",
      commercialUseAllowed: Boolean(obj.license.commercialUseAllowed),
      requiresAttribution: Boolean(obj.license.requiresAttribution),
      shareAlike: Boolean(obj.license.shareAlike),
      status: obj.license.status || "unknown",
    };
  }

  if (obj.source) {
    obj.source = {
      provider: obj.source.provider || "manual",
      sourceUrl: obj.source.sourceUrl || "",
      attribution: obj.source.attribution || "",
      metadataSource: obj.source.metadataSource || "",
    };
  }

  obj.isExternal = isExternalMovie(obj);
  return obj;
}

/** Admin serializer: full record + computed publication checklist. */
function toAdminMovie(movie) {
  if (!movie) return movie;
  const obj = movie.toObject ? movie.toObject() : { ...movie };
  delete obj.__v;
  obj.publicationChecks = evaluatePublicationChecks(obj);
  obj.isExternal = isExternalMovie(obj);
  return obj;
}

module.exports = {
  EXTERNAL_PROVIDERS,
  escapeRegex,
  slugify,
  publishedFilter,
  isExternalMovie,
  isPublished,
  hasPlayableSource,
  evaluatePublicationChecks,
  toPublicMovie,
  toAdminMovie,
};
