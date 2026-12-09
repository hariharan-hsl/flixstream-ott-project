const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^(https?:\/\/|\/uploads\/)/i;

const isValidEmail = (v) => typeof v === "string" && EMAIL_RE.test(v.trim());
const isValidUrl = (v) => typeof v === "string" && URL_RE.test(v.trim());

function pick(body, allowed) {
  const out = {};
  for (const key of allowed) {
    if (body && Object.prototype.hasOwnProperty.call(body, key)) out[key] = body[key];
  }
  return out;
}

/**
 * Validate + whitelist a movie payload.
 * Returns { error } or { data } with cleaned values.
 */
function sanitizeMovie(body, { partial = false } = {}) {
  const allowed = [
    "title", "description", "poster", "backdrop", "trailerUrl", "category",
    "year", "language", "duration", "rating", "type", "featured",
    "director", "platform", "genre", "cast",
  ];
  const data = pick(body || {}, allowed);

  if (!partial && !(data.title && String(data.title).trim())) {
    return { error: "Movie title is required." };
  }
  if (data.title !== undefined && !String(data.title).trim()) {
    return { error: "Movie title is required." };
  }
  if (data.description !== undefined && !partial && !String(data.description || "").trim()) {
    // Description is required on create (per form validation rules).
    return { error: "Movie description is required." };
  }
  for (const field of ["poster", "backdrop", "trailerUrl"]) {
    if (data[field] && !isValidUrl(String(data[field]))) {
      return { error: `${field} must be a valid http(s) URL.` };
    }
  }

  // Optional playback source (MP4/WebM and/or HLS). Admins can attach a
  // verified source to a manually managed title. Raw URLs are never sent to
  // the public API — playback always goes through the signed proxy.
  if (body.playbackUrl !== undefined || body.hlsUrl !== undefined) {
    const playbackUrl = String(body.playbackUrl || "").trim();
    const hlsUrl = String(body.hlsUrl || "").trim();
    if (playbackUrl && !isValidUrl(playbackUrl)) {
      return { error: "playbackUrl must be a valid http(s) URL." };
    }
    if (hlsUrl && !isValidUrl(hlsUrl)) {
      return { error: "hlsUrl must be a valid http(s) URL." };
    }
    data.video = {
      playbackUrl,
      hlsUrl,
      format: hlsUrl ? "hls" : playbackUrl ? "mp4" : "none",
      hostingProvider: String(body.videoHostingProvider || "external").slice(0, 60),
      hostedByUs: false,
      available: Boolean(playbackUrl || hlsUrl),
      testStatus: "untested",
      testMessage: "",
    };
  }

  if (data.rating !== undefined && data.rating !== "" && data.rating !== null) {
    const rating = Number(data.rating);
    if (!Number.isFinite(rating) || rating < 0 || rating > 10) {
      return { error: "Rating must be between 0 and 10." };
    }
    data.rating = rating;
  }
  if (data.year !== undefined && data.year !== "" && data.year !== null) {
    const year = Number(data.year);
    if (!Number.isInteger(year) || year < 1900 || year > 2035) {
      return { error: "Release year must be a valid year." };
    }
    data.year = year;
  }
  if (data.type !== undefined && !["movie", "tv"].includes(data.type)) {
    return { error: "Type must be movie or tv." };
  }
  if (data.genre !== undefined && !Array.isArray(data.genre)) data.genre = [data.genre];
  if (data.cast !== undefined && !Array.isArray(data.cast)) data.cast = [];
  return { data };
}

module.exports = { EMAIL_RE, isValidEmail, isValidUrl, pick, sanitizeMovie };
