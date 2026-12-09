/**
 * Signed playback proxy.
 *
 * GET /api/stream/:id?token=<signed>&u=<optional base64 upstream>
 *
 * - The entry request loads the movie, verifies the signed token and the
 *   publication/availability state, then proxies the MP4/WebM or HLS
 *   manifest.
 * - HLS manifests are rewritten so segment/key/manifest URIs also pass
 *   through this signed proxy. Those sub-requests are authorised by the
 *   same short-lived token and a signed host allowlist (no DB hit per
 *   segment).
 * - Range requests are forwarded so seeking works for MP4/WebM.
 */

const express = require("express");
const { Readable } = require("stream");
const Movie = require("../models/Movie");
const { verifyPlaybackToken } = require("../services/playback");
const { assertPublicHttpUrl, fetchWithTimeout } = require("../services/discovery/http");

const router = express.Router();

function decodeUpstream(value) {
  try {
    return Buffer.from(String(value), "base64url").toString("utf8");
  } catch {
    return "";
  }
}

function encodeUpstream(url) {
  return Buffer.from(String(url), "utf8").toString("base64url");
}

function isAllowedHost(hostname, allowed) {
  const host = String(hostname || "").toLowerCase();
  return allowed.has(host);
}

function rewriteManifest(text, manifestUrl, id, token, allowedHosts) {
  const base = new URL(manifestUrl);
  const proxyBase = `/api/stream/${encodeURIComponent(id)}`;
  const tokenPart = `token=${encodeURIComponent(token)}`;

  const toProxy = (uri) => {
    if (!uri) return uri;
    let absolute;
    try {
      absolute = new URL(uri, base).href;
      const parsed = new URL(absolute);
      assertPublicHttpUrl(absolute);
      if (!isAllowedHost(parsed.hostname, allowedHosts)) return uri;
    } catch {
      return uri;
    }
    return `${proxyBase}?${tokenPart}&u=${encodeUpstream(absolute)}`;
  };

  return text
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith("#")) {
        // Rewrite URI="..." attributes (keys, init segments, media renditions).
        return line.replace(/URI="([^"]+)"/g, (_match, uri) => `URI="${toProxy(uri)}"`);
      }
      return toProxy(trimmed);
    })
    .join("\n");
}

function upstreamHeaders(req) {
  const headers = {
    "User-Agent": "FlixStreamOTT/1.0 playback proxy",
    Accept: "*/*",
  };
  if (req.headers.range) headers.Range = req.headers.range;
  if (req.headers["if-range"]) headers["If-Range"] = req.headers["if-range"];
  return headers;
}

function writeUpstreamHeaders(res, upstream, { manifest }) {
  const headers = {
    "Cache-Control": manifest ? "private, max-age=10" : "private, max-age=300",
    "X-Content-Type-Options": "nosniff",
  };
  const type = upstream.headers.get("content-type");
  if (type) headers["Content-Type"] = type;
  const acceptRanges = upstream.headers.get("accept-ranges");
  if (acceptRanges) headers["Accept-Ranges"] = acceptRanges;
  const contentRange = upstream.headers.get("content-range");
  if (contentRange) headers["Content-Range"] = contentRange;
  const etag = upstream.headers.get("etag");
  if (etag) headers.ETag = etag;
  const lastModified = upstream.headers.get("last-modified");
  if (lastModified) headers["Last-Modified"] = lastModified;
  const contentLength = upstream.headers.get("content-length");
  const contentEncoding = upstream.headers.get("content-encoding");
  if (contentLength && !contentEncoding && !manifest) headers["Content-Length"] = contentLength;
  return headers;
}

async function proxy(req, res, { id, upstreamUrl, token, allowedHosts }) {
  const upstream = await fetchWithTimeout(
    upstreamUrl,
    {
      method: "GET",
      headers: upstreamHeaders(req),
      redirect: "follow",
    },
    25000
  );

  if (!upstream.ok && upstream.status !== 206) {
    try { await upstream.body?.cancel(); } catch { /* ignore */ }
    return res.status(502).json({ error: `Upstream video responded ${upstream.status}.` });
  }

  const finalUrl = upstream.url || upstreamUrl;
  const contentType = String(upstream.headers.get("content-type") || "").toLowerCase();
  const isManifest =
    /mpegurl/.test(contentType) ||
    /\.m3u8(\?|$)/i.test(finalUrl) ||
    /\.m3u8(\?|$)/i.test(upstreamUrl);

  if (isManifest) {
    const text = await upstream.text();
    if (!/#EXTM3U/i.test(text)) {
      return res.status(502).json({ error: "Upstream did not return a valid HLS manifest." });
    }
    const rewritten = rewriteManifest(text, finalUrl, id, token, allowedHosts);
    res.status(200);
    res.setHeader("Content-Type", "application/vnd.apple.mpegurl; charset=utf-8");
    res.setHeader("Cache-Control", "private, max-age=5");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.send(rewritten);
  }

  res.status(upstream.status);
  const headers = writeUpstreamHeaders(res, upstream, { manifest: false });
  for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);

  if (!upstream.body) return res.end();

  const nodeStream = Readable.fromWeb(upstream.body);
  nodeStream.on("error", () => {
    if (!res.headersSent) res.status(502).end();
    else res.destroy();
  });
  res.on("close", () => {
    nodeStream.destroy();
  });
  nodeStream.pipe(res);
}

// GET /api/stream/:id — entry point or HLS sub-resource
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const token = String(req.query.token || "");
    const payload = verifyPlaybackToken(token, id);
    if (!payload) {
      return res.status(401).json({ error: "Playback link is invalid or has expired. Reload the movie to continue." });
    }

    const allowlisted = new Set([
      ...(Array.isArray(payload.h) ? payload.h.map((h) => String(h).toLowerCase()) : []),
      ...String(process.env.STREAM_ALLOWED_HOSTS || "")
        .split(",")
        .map((h) => h.trim().toLowerCase())
        .filter(Boolean),
    ]);

    const upstreamParam = req.query.u ? decodeUpstream(req.query.u) : "";

    // HLS sub-resource (segment / key / variant manifest): authorised by the
    // signed token + host allowlist. No DB round-trip per segment.
    if (upstreamParam) {
      let parsed;
      try {
        parsed = assertPublicHttpUrl(upstreamParam);
      } catch {
        return res.status(400).json({ error: "Invalid stream resource." });
      }
      if (!isAllowedHost(parsed.hostname, allowlisted)) {
        return res.status(403).json({ error: "Stream host is not allowed." });
      }
      return proxy(req, res, {
        id,
        upstreamUrl: parsed.href,
        token,
        allowedHosts: allowlisted,
      });
    }

    // Entry request: confirm the movie is still publishable (or the token
    // holder is an admin preview).
    const movie = await Movie.findById(id);
    if (!movie) return res.status(404).json({ error: "Movie not found." });

    const status = movie.publication?.status;
    const published = !status || status === "published";
    if (!published && !payload.p) {
      return res.status(403).json({ error: "This title is not published for streaming." });
    }

    const video = movie.video || {};
    if (!video.available || (!video.playbackUrl && !video.hlsUrl)) {
      return res.status(409).json({ error: "Video is not available for this title." });
    }

    const upstreamUrl = video.hlsUrl || video.playbackUrl;
    const parsed = assertPublicHttpUrl(upstreamUrl);

    // Ensure the token's host allowlist covers the actual source.
    allowlisted.add(parsed.hostname.toLowerCase());

    return proxy(req, res, {
      id,
      upstreamUrl: parsed.href,
      token,
      allowedHosts: allowlisted,
    });
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({ error: err.message || "Streaming failed." });
    } else {
      res.destroy();
    }
  }
});

module.exports = router;
