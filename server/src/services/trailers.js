/**
 * TMDB trailer enrichment.
 *
 * Fills the existing `trailerUrl` field for catalogue titles by looking up
 * the official YouTube trailer on TMDB. This is a *promotional* enrichment:
 * a trailer does NOT grant streaming rights for the feature itself, so it is
 * independent of `TMDB_COMMERCIAL_AUTHORIZED` (which only gates the metadata
 * discovery provider).
 *
 * Credentials are read from the server environment:
 *   TMDB_ACCESS_TOKEN  (v4 read access token, preferred)
 *   TMDB_API_KEY       (v3 API key, used when no access token is set)
 *
 * Nothing here runs automatically — an admin triggers the backfill (or runs
 * `npm run trailers`) and the CLI/route reports progress.
 */
const Movie = require("../models/Movie");
const { fetchWithTimeout } = require("./discovery/http");

const TMDB_BASE = "https://api.themoviedb.org/3";
const DEFAULT_TIMEOUT_MS = 20000;
const MIN_MATCH_SCORE = 45;
const REQUEST_GAP_MS = 140;

// TMDB's default /videos response is English-only, which hides trailers for
// Indian and other non-English titles. Ask for the languages we catalogue.
const VIDEO_LANGUAGES = [
  "en", "hi", "ta", "te", "ml", "kn", "bn", "pa", "mr", "gu", "ur",
  "ko", "ja", "es", "fr", "de", "zh", "ru", "it", "tr", "id", "th",
  "vi", "pl", "nl", "sv", "da", "no", "fi", "cs", "el", "he", "ar",
  "fa", "uk", "ro", "hu", "bg", "hr", "sk", "sl", "et", "lv", "lt",
  "is", "ms", "fil",
].join(",");

let configurationCache = null;
let job = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* ────────────────────────────────────────────────────────────
   Credentials + low-level TMDB client
   ──────────────────────────────────────────────────────────── */

function getCredentials() {
  const apiKey = String(process.env.TMDB_API_KEY || "").trim();
  const accessToken = String(process.env.TMDB_ACCESS_TOKEN || "").trim();
  return {
    apiKey,
    accessToken,
    configured: Boolean(apiKey || accessToken),
    authorized:
      String(process.env.TMDB_COMMERCIAL_AUTHORIZED || "").toLowerCase() === "true",
  };
}

async function tmdbRequest(path, { retries = 2 } = {}) {
  const credentials = getCredentials();
  if (!credentials.configured) {
    const error = new Error(
      "TMDB credentials are not configured. Set TMDB_ACCESS_TOKEN or TMDB_API_KEY in server/.env."
    );
    error.statusCode = 503;
    error.code = "TMDB_NOT_CONFIGURED";
    throw error;
  }

  const url = new URL(`${TMDB_BASE}${path}`);
  const headers = { Accept: "application/json" };
  if (credentials.accessToken) headers.Authorization = `Bearer ${credentials.accessToken}`;
  else url.searchParams.set("api_key", credentials.apiKey);

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetchWithTimeout(
        url.toString(),
        { headers, redirect: "follow" },
        DEFAULT_TIMEOUT_MS
      );

      if (res.status === 429) {
        const retryAfter = Number(res.headers.get("retry-after")) || 1;
        await sleep(Math.min(retryAfter, 5) * 1000);
        continue;
      }
      if (!res.ok) {
        const error = new Error(
          res.status === 401 || res.status === 403
            ? "TMDB rejected the credentials (401/403). Check the API key/access token."
            : `TMDB request failed (${res.status}).`
        );
        error.statusCode = res.status === 401 || res.status === 403 ? 403 : 502;
        // Retry only server errors.
        if (res.status >= 500 && attempt < retries) {
          lastError = error;
          await sleep(600 * (attempt + 1));
          continue;
        }
        throw error;
      }
      return await res.json();
    } catch (err) {
      lastError = err;
      if (err.statusCode === 403) throw err;
      if (attempt >= retries) throw err;
      await sleep(600 * (attempt + 1));
    }
  }
  throw lastError || new Error("TMDB request failed.");
}

async function getConfiguration({ refresh = false } = {}) {
  if (configurationCache && !refresh) return configurationCache;
  const data = await tmdbRequest("/configuration");
  const images = data.images || {};
  configurationCache = {
    imageBaseUrl: images.secure_base_url || "https://image.tmdb.org/t/p/",
    posterSizes: images.poster_sizes || [],
    backdropSizes: images.backdrop_sizes || [],
    profileSizes: images.profile_sizes || [],
    logoSizes: images.logo_sizes || [],
    changeKeys: images.change_keys || [],
  };
  return configurationCache;
}

/* ────────────────────────────────────────────────────────────
   Title / video matching
   ──────────────────────────────────────────────────────────── */

function normalizeTitle(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function isUsableTrailerUrl(raw) {
  const url = String(raw || "").trim();
  if (!url) return false;
  return (
    /(?:youtube\.com|youtu\.be|vimeo\.com)/i.test(url) ||
    /\.(mp4|webm|ogv|m4v|m3u8)(\?|#|$)/i.test(url)
  );
}

const STOPWORDS = new Set([
  "the", "and", "of", "a", "an", "to", "in", "on", "for", "with", "part", "le", "la", "el",
]);

function titleTokens(value) {
  return normalizeTitle(value)
    .split(" ")
    .filter((token) => token.length >= 3 && !STOPWORDS.has(token));
}

function tokenOverlap(a, b) {
  const left = new Set(titleTokens(a));
  const right = new Set(titleTokens(b));
  if (!left.size || !right.size) return 0;
  let shared = 0;
  for (const token of left) if (right.has(token)) shared += 1;
  return shared / Math.min(left.size, right.size);
}

function scoreCandidate(candidate, title, year) {
  const wanted = normalizeTitle(title);
  const found = normalizeTitle(candidate.title);
  if (!wanted || !found) return -1;

  let score = 0;
  const exact = wanted === found;
  const yearDiff = year && candidate.year ? Math.abs(candidate.year - year) : null;

  if (exact) score += 60;
  else if (found.startsWith(wanted) || wanted.startsWith(found)) score += 34;
  else if (found.includes(wanted) || wanted.includes(found)) score += 18;
  else {
    // Alias fallback, e.g. catalogue "Aquaman 2" → TMDB
    // "Aquaman and the Lost Kingdom". Require a close release year so a
    // sequel number never resolves to the original film.
    const overlap = tokenOverlap(title, candidate.title);
    if (overlap >= 0.5 && yearDiff !== null && yearDiff <= 1) score += 18;
    else return -1;
  }

  if (year && candidate.year) {
    if (yearDiff === 0) score += 40;
    else if (yearDiff === 1) score += 22;
    else if (yearDiff <= 2) score += 6;
    else score -= exact ? 10 : 30;
  } else if (year) {
    score -= 5;
  }

  score += Math.min(candidate.popularity / 100, 10);
  score += Math.min(Math.log10(candidate.voteCount + 1) * 3, 9);
  return score;
}

async function searchCandidates({ title, year, type }) {
  const isTv = String(type || "").toLowerCase() === "tv";
  const buildPath = (withYear) => {
    const params = new URLSearchParams({
      query: String(title || "").trim(),
      include_adult: "false",
      language: "en-US",
      page: "1",
    });
    if (withYear && year) {
      params.set(isTv ? "first_air_date_year" : "year", String(year));
    }
    return `/${isTv ? "search/tv" : "search/movie"}?${params.toString()}`;
  };

  let data = await tmdbRequest(buildPath(true));
  if (!Array.isArray(data.results) || data.results.length === 0) {
    data = await tmdbRequest(buildPath(false));
  }

  return (data.results || []).map((row) => ({
    tmdbId: String(row.id),
    title: row.title || row.name || row.original_title || row.original_name || "",
    year:
      Number(String(row.release_date || row.first_air_date || "").slice(0, 4)) || null,
    popularity: Number(row.popularity) || 0,
    voteCount: Number(row.vote_count) || 0,
    isTv,
  }));
}

function scoreVideo(video) {
  const type = String(video.type || "").toLowerCase();
  let score = 0;
  if (type === "trailer") score += 60;
  else if (type === "teaser") score += 34;
  else if (type === "clip") score += 6;
  else if (type === "featurette") score += 3;
  else score -= 5;

  if (video.official) score += 20;
  if (/official/i.test(video.name || "")) score += 8;
  if (/trailer/i.test(video.name || "")) score += 6;
  if (String(video.iso_639_1 || "").toLowerCase().startsWith("en")) score += 8;
  return score;
}

async function trailerForCandidate(candidate) {
  const path =
    `/${candidate.isTv ? "tv" : "movie"}/${encodeURIComponent(candidate.tmdbId)}/videos` +
    `?include_video_language=${VIDEO_LANGUAGES}`;
  const data = await tmdbRequest(path);
  const videos = (data.results || []).filter(
    (video) =>
      video.site === "YouTube" && /^[\w-]{6,}$/.test(String(video.key || ""))
  );
  if (!videos.length) return null;

  const best = videos
    .map((video) => ({ video, score: scoreVideo(video) }))
    .sort((a, b) => b.score - a.score)[0].video;

  return {
    trailerUrl: `https://www.youtube.com/watch?v=${best.key}`,
    videoKey: best.key,
    videoName: best.name || "",
    videoType: best.type || "",
    official: Boolean(best.official),
    language: best.iso_639_1 || "",
    tmdbId: candidate.tmdbId,
    matchedTitle: candidate.title,
    matchedYear: candidate.year,
    matchScore: Math.round(candidate.score),
  };
}

/**
 * Find the best available YouTube trailer for a title.
 * Tries the top few TMDB matches so a metadata record with no videos does not
 * stop the search.
 */
async function findTrailerFor({ title, year, type } = {}) {
  const cleanTitle = String(title || "").trim();
  if (!cleanTitle) return null;

  const candidates = await searchCandidates({ title: cleanTitle, year, type });
  const ranked = candidates
    .map((candidate) => ({ ...candidate, score: scoreCandidate(candidate, cleanTitle, year) }))
    .filter((candidate) => candidate.score >= MIN_MATCH_SCORE)
    .sort((a, b) => b.score - a.score);

  for (const candidate of ranked.slice(0, 3)) {
    try {
      const trailer = await trailerForCandidate(candidate);
      if (trailer) return trailer;
    } catch {
      // Try the next candidate on a per-title failure.
    }
    await sleep(REQUEST_GAP_MS);
  }
  return null;
}

/* ────────────────────────────────────────────────────────────
   Backfill
   ──────────────────────────────────────────────────────────── */

async function backfillTrailers({
  onlyMissing = true,
  overwrite = false,
  dryRun = false,
  limit = 0,
  onProgress,
} = {}) {
  const docs = await Movie.find({})
    .select("_id title year type trailerUrl")
    .sort({ year: -1, title: 1 })
    .lean();

  let targets = docs;
  if (!overwrite) {
    targets = docs.filter((doc) =>
      onlyMissing ? !isUsableTrailerUrl(doc.trailerUrl) : true
    );
  }
  if (limit > 0) targets = targets.slice(0, limit);

  const summary = {
    total: docs.length,
    targeted: targets.length,
    processed: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
    dryRun: Boolean(dryRun),
    startedAt: new Date().toISOString(),
    results: [],
  };

  for (const doc of targets) {
    summary.processed += 1;
    let result;
    try {
      const match = await findTrailerFor(doc);
      if (!match) {
        summary.skipped += 1;
        result = {
          id: String(doc._id),
          title: doc.title,
          year: doc.year,
          status: "not_found",
        };
      } else {
        if (!dryRun) {
          await Movie.updateOne(
            { _id: doc._id },
            { $set: { trailerUrl: match.trailerUrl } }
          );
        }
        summary.updated += 1;
        result = {
          id: String(doc._id),
          title: doc.title,
          year: doc.year,
          status: "updated",
          trailerUrl: match.trailerUrl,
          trailerName: match.videoName,
          trailerType: match.videoType,
          matchedTitle: match.matchedTitle,
          matchedYear: match.matchedYear,
          matchScore: match.matchScore,
        };
      }
    } catch (err) {
      summary.failed += 1;
      result = {
        id: String(doc._id),
        title: doc.title,
        year: doc.year,
        status: "error",
        error: err.message,
      };
    }

    summary.results.push(result);
    if (typeof onProgress === "function") {
      onProgress(summary, doc, result);
    }
    await sleep(REQUEST_GAP_MS);
  }

  const remaining = await Movie.countDocuments({
    $or: [
      { trailerUrl: { $exists: false } },
      { trailerUrl: "" },
      { trailerUrl: null },
    ],
  });

  summary.finishedAt = new Date().toISOString();
  summary.missingAfter = remaining;
  return summary;
}

/* ────────────────────────────────────────────────────────────
   Status + background job (used by the admin API)
   ──────────────────────────────────────────────────────────── */

async function getTrailerStatus() {
  const credentials = getCredentials();
  let configuration = configurationCache;
  let configurationError = "";

  if (credentials.configured && !configuration) {
    try {
      configuration = await getConfiguration();
    } catch (err) {
      configurationError = err.message;
    }
  }

  const docs = await Movie.find({}).select("trailerUrl").lean();
  const withTrailer = docs.filter((doc) => isUsableTrailerUrl(doc.trailerUrl)).length;

  return {
    configured: credentials.configured,
    authMode: credentials.accessToken
      ? "bearer"
      : credentials.apiKey
        ? "api_key"
        : "none",
    discoveryAuthorized: credentials.authorized,
    configuration,
    configurationError,
    counts: {
      total: docs.length,
      withTrailer,
      missing: docs.length - withTrailer,
    },
    job,
  };
}

function getBackfillJob() {
  return job;
}

function startBackfillJob(options = {}) {
  if (job && job.running) {
    const error = new Error("A trailer backfill is already running.");
    error.statusCode = 409;
    throw error;
  }

  job = {
    id: `trailers-${Date.now()}`,
    running: true,
    dryRun: Boolean(options.dryRun),
    overwrite: Boolean(options.overwrite),
    startedAt: new Date().toISOString(),
    finishedAt: null,
    total: 0,
    targeted: 0,
    processed: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
    current: "",
    lastResult: null,
    error: null,
  };

  const run = async () => {
    try {
      const summary = await backfillTrailers({
        ...options,
        onProgress: (snapshot, doc, result) => {
          job.total = snapshot.total;
          job.targeted = snapshot.targeted;
          job.processed = snapshot.processed;
          job.updated = snapshot.updated;
          job.skipped = snapshot.skipped;
          job.failed = snapshot.failed;
          job.current = doc ? doc.title : "";
          job.lastResult = result || null;
        },
      });
      job.total = summary.total;
      job.targeted = summary.targeted;
      job.processed = summary.processed;
      job.updated = summary.updated;
      job.skipped = summary.skipped;
      job.failed = summary.failed;
      job.missingAfter = summary.missingAfter;
      job.running = false;
      job.finishedAt = new Date().toISOString();
    } catch (err) {
      job.running = false;
      job.error = err.message;
      job.finishedAt = new Date().toISOString();
    }
  };

  // Fire and forget: the admin polls GET /trailers/backfill for progress.
  run();
  return job;
}

module.exports = {
  getCredentials,
  getConfiguration,
  isUsableTrailerUrl,
  findTrailerFor,
  backfillTrailers,
  getTrailerStatus,
  getBackfillJob,
  startBackfillJob,
};
