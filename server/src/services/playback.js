/**
 * Signed playback URLs for paid content.
 *
 * The browser never receives a raw video URL. It asks
 * `GET /api/movies/:id/playback` (session + active subscription required)
 * and receives a short-lived HMAC-signed URL to `/api/stream/:id`.
 * The stream proxy verifies the signature on every request (including HLS
 * segments) before fetching the upstream media.
 */

const crypto = require("crypto");

const DEFAULT_TTL_MS = 20 * 60 * 1000; // 20 minutes

function secret() {
  return (
    process.env.PLAYBACK_SIGNING_SECRET ||
    process.env.SESSION_SECRET ||
    "dev-only-playback-secret-change-me"
  );
}

function base64url(buffer) {
  return Buffer.from(buffer).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64url(value) {
  const padded = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(padded, "base64");
}

function sign(payload) {
  return base64url(crypto.createHmac("sha256", secret()).update(payload).digest());
}

function createPlaybackToken({ movieId, userId, ttlMs = DEFAULT_TTL_MS, hosts = [], preview = false }) {
  const expiresAt = Date.now() + Math.min(Math.max(Number(ttlMs) || DEFAULT_TTL_MS, 60_000), 6 * 60 * 60 * 1000);
  const hostList = Array.isArray(hosts)
    ? [...new Set(hosts.map((h) => String(h).toLowerCase()).filter(Boolean))]
    : [];
  const payload = base64url(JSON.stringify({
    m: String(movieId),
    u: String(userId || ""),
    e: expiresAt,
    h: hostList,
    p: preview ? 1 : 0,
  }));
  return { token: `${payload}.${sign(payload)}`, expiresAt };
}

function verifyPlaybackToken(token, movieId) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  let data;
  try {
    data = JSON.parse(fromBase64url(payload).toString("utf8"));
  } catch {
    return null;
  }
  if (!data || !data.e || Number(data.e) < Date.now()) return null;
  if (movieId !== undefined && String(data.m) !== String(movieId)) return null;
  return data;
}

/** Subscription gate used by the playback endpoint. */
function hasPlaybackAccess(user) {
  if (!user) return false;
  if (user.role === "admin") return true;
  if (user.subscriptionStatus !== "active") return false;
  if (!user.subscriptionExpiresAt) return false;
  return new Date(user.subscriptionExpiresAt).getTime() > Date.now();
}

function getPlaybackSource(movie) {
  const video = (movie && movie.video) || {};
  if (video.hlsUrl) return { url: video.hlsUrl, type: "hls" };
  if (video.playbackUrl) return { url: video.playbackUrl, type: "mp4" };
  return null;
}

function streamHostAllowlist(movie) {
  const hosts = new Set();
  const add = (raw) => {
    if (!raw) return;
    try {
      hosts.add(new URL(raw).hostname.toLowerCase());
    } catch {
      /* ignore invalid */
    }
  };
  const source = getPlaybackSource(movie);
  if (source) add(source.url);
  add(movie && movie.trailerUrl);
  String(process.env.STREAM_ALLOWED_HOSTS || "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean)
    .forEach((h) => hosts.add(h));
  return hosts;
}

/** Hosts baked into the signed token so HLS segment requests need no DB hit. */
function getSourceHosts(movie) {
  return [...streamHostAllowlist(movie)];
}

module.exports = {
  DEFAULT_TTL_MS,
  createPlaybackToken,
  verifyPlaybackToken,
  hasPlaybackAccess,
  getPlaybackSource,
  streamHostAllowlist,
  getSourceHosts,
};
