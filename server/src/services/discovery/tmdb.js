/**
 * TMDB discovery — GATED.
 *
 * TMDB's terms require commercial authorization for a commercial OTT
 * product. This provider stays disabled unless BOTH:
 *   TMDB_API_KEY (or TMDB_ACCESS_TOKEN) is set, AND
 *   TMDB_COMMERCIAL_AUTHORIZED === "true"
 *
 * Even when enabled, TMDB only supplies metadata/artwork. It NEVER supplies
 * a streaming license, so candidates are always metadata-only and cannot be
 * published without a separately licensed video source.
 */

const { fetchJson } = require("./http");
const { stripHtml } = require("./license");
const { findTrailerFor } = require("../trailers");

const PROVIDER = "tmdb";
const PROVIDER_LABEL = "TMDB";
const IMG = "https://image.tmdb.org/t/p";

function getConfig() {
  const apiKey = String(process.env.TMDB_API_KEY || "").trim();
  const accessToken = String(process.env.TMDB_ACCESS_TOKEN || "").trim();
  const authorized =
    String(process.env.TMDB_COMMERCIAL_AUTHORIZED || "").toLowerCase() === "true";
  return { apiKey, accessToken, authorized, hasCredentials: Boolean(apiKey || accessToken) };
}

function getStatus() {
  const cfg = getConfig();
  return {
    provider: PROVIDER,
    providerLabel: PROVIDER_LABEL,
    ready: cfg.authorized && cfg.hasCredentials,
    requiresAuthorization: true,
    authorized: cfg.authorized,
    hasCredentials: cfg.hasCredentials,
    notice: !cfg.authorized
      ? "Disabled until commercial authorization is confirmed. Set TMDB_COMMERCIAL_AUTHORIZED=true only after obtaining the required TMDB commercial terms."
      : !cfg.hasCredentials
        ? "Authorization is recorded but no TMDB API key/token is configured."
        : "TMDB metadata discovery is enabled. Streaming rights must come from a separate licensed video source.",
  };
}

function assertReady() {
  const status = getStatus();
  if (!status.ready) {
    const error = new Error(status.notice);
    error.statusCode = 403;
    error.code = "TMDB_NOT_AUTHORIZED";
    throw error;
  }
  return getConfig();
}

async function tmdbFetch(path, cfg) {
  const url = new URL(`https://api.themoviedb.org/3${path}`);
  const headers = { Accept: "application/json" };
  if (cfg.accessToken) headers.Authorization = `Bearer ${cfg.accessToken}`;
  else url.searchParams.set("api_key", cfg.apiKey);
  return fetchJson(url.toString(), { headers });
}

function mapMovie(doc) {
  const title = stripHtml(doc.title || doc.original_title || "Untitled");
  const description = stripHtml(doc.overview || "");
  const year = Number(String(doc.release_date || "").slice(0, 4)) || new Date().getFullYear();
  const genres = Array.isArray(doc.genres)
    ? doc.genres.map((g) => g.name)
    : Array.isArray(doc.genre_ids)
      ? []
      : [];
  const poster = doc.poster_path ? `${IMG}/w500${doc.poster_path}` : "";
  const backdrop = doc.backdrop_path ? `${IMG}/w1280${doc.backdrop_path}` : poster;
  const sourceUrl = doc.id ? `https://www.themoviedb.org/movie/${doc.id}` : "";
  const license = {
    name: "TMDB metadata only",
    url: "https://www.themoviedb.org/documentation/api/terms-of-use",
    commercialUseAllowed: false,
    requiresAttribution: true,
    shareAlike: false,
    attribution: "Metadata and artwork from TMDB. TMDB does not grant streaming rights.",
    status: "metadata-only",
    reason:
      "TMDB supplies metadata/artwork only. A separately licensed video source is required before any streaming.",
  };

  return {
    provider: PROVIDER,
    providerLabel: PROVIDER_LABEL,
    externalId: String(doc.id),
    title,
    description,
    year,
    duration: "",
    language: doc.original_language ? String(doc.original_language).toUpperCase() : "English",
    category: genres[0] || "Drama",
    genre: genres,
    poster,
    backdrop,
    trailerUrl: "",
    video: {
      playbackUrl: "",
      hlsUrl: "",
      format: "none",
      mimeType: "",
      hostingProvider: "",
      available: false,
    },
    source: {
      provider: PROVIDER,
      externalId: String(doc.id),
      sourceUrl,
      metadataSource: `TMDB API (movie ${doc.id})`,
      attribution: `Metadata and artwork from TMDB${sourceUrl ? ` — ${sourceUrl}` : ""}.`,
      discoveredAt: new Date(),
    },
    license,
    commercialUseAllowed: false,
    requiresAttribution: true,
    needsVideoSource: true,
    warnings: [
      "TMDB provides metadata only. Do not publish this title until a commercial streaming license and a verified video source are attached.",
      "TMDB terms require attribution and commercial authorization.",
    ],
    rightsNote:
      "TMDB is a metadata catalogue. It does not make a movie free to stream on your platform.",
  };
}

async function searchTmdb({ query = "", limit = 12 } = {}) {
  const cfg = assertReady();
  const q = String(query || "").trim();
  if (!q) {
    return {
      provider: PROVIDER,
      providerLabel: PROVIDER_LABEL,
      query: q,
      items: [],
      total: 0,
      notice: "Enter a title to search TMDB metadata.",
    };
  }
  const max = Math.min(Math.max(Number(limit) || 12, 1), 40);
  const data = await tmdbFetch(
    `/search/movie?query=${encodeURIComponent(q)}&include_adult=false&language=en-US&page=1`,
    cfg
  );
  const items = (data.results || []).slice(0, max).map(mapMovie);
  return {
    provider: PROVIDER,
    providerLabel: PROVIDER_LABEL,
    query: q,
    items,
    total: items.length,
    notice:
      "TMDB results contain metadata only. Commercial streaming rights must be acquired separately.",
  };
}

async function investigateTmdb({ externalId } = {}) {
  const cfg = assertReady();
  const id = String(externalId || "").trim();
  if (!id) throw new Error("A TMDB movie id is required.");
  const doc = await tmdbFetch(`/movie/${encodeURIComponent(id)}?language=en-US`, cfg);
  const mapped = mapMovie(doc);

  // Trailer is promotional and optional; failure must never block metadata.
  try {
    const trailer = await findTrailerFor({
      title: doc.title || doc.original_title,
      year: mapped.year,
      type: "movie",
    });
    if (trailer) {
      mapped.trailerUrl = trailer.trailerUrl;
      mapped.trailer = {
        name: trailer.videoName,
        type: trailer.videoType,
        official: trailer.official,
      };
    }
  } catch {
    /* keep trailerUrl empty */
  }

  return mapped;
}

module.exports = { PROVIDER, PROVIDER_LABEL, getStatus, searchTmdb, investigateTmdb };
