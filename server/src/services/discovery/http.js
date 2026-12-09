/**
 * Small, safe HTTP helpers for the external discovery providers.
 * Node 20+ provides global fetch / AbortController.
 */

const DEFAULT_TIMEOUT_MS = 20000;

function assertPublicHttpUrl(raw) {
  let url;
  try {
    url = new URL(String(raw || "").trim());
  } catch {
    throw new Error("Invalid URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http(s) URLs are allowed.");
  }
  if (url.username || url.password) {
    throw new Error("URLs with embedded credentials are not allowed.");
  }
  const host = url.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "[::1]" ||
    host === "::1" ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /\.local$/.test(host)
  ) {
    throw new Error("Private or local network URLs are not allowed.");
  }
  return url;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "User-Agent": "FlixStreamOTT/1.0 (commercial catalog compliance tool)",
        Accept: "application/json,text/plain,*/*",
        ...(options.headers || {}),
      },
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson(url, options = {}, timeoutMs) {
  const res = await fetchWithTimeout(url, options, timeoutMs);
  if (!res.ok) {
    throw new Error(`Upstream request failed (${res.status}).`);
  }
  return res.json();
}

async function fetchText(url, options = {}, timeoutMs) {
  const res = await fetchWithTimeout(url, options, timeoutMs);
  if (!res.ok) {
    throw new Error(`Upstream request failed (${res.status}).`);
  }
  return res.text();
}

module.exports = { assertPublicHttpUrl, fetchWithTimeout, fetchJson, fetchText, DEFAULT_TIMEOUT_MS };
