/**
 * Wikimedia Commons video discovery.
 *
 * Commons hosts millions of freely licensed media files. Metadata and the
 * file's declared license are available through the public MediaWiki API.
 * We only surface items whose declared license permits commercial reuse;
 * an administrator still has to record rights evidence and pass the video
 * test before anything can be published.
 */

const { fetchJson } = require("./http");
const { classifyLicense, buildAttribution, stripHtml } = require("./license");

const API = "https://commons.wikimedia.org/w/api.php";
const PROVIDER = "wikimedia";
const PROVIDER_LABEL = "Wikimedia Commons";
const DEFAULT_QUERY = "short film";

function formatDuration(seconds) {
  const total = Math.round(Number(seconds) || 0);
  if (!total) return "";
  const h = Math.floor(total / 3600);
  const m = Math.round((total % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}

function parseYear(meta) {
  const raw = `${meta.DateTimeOriginal?.value || ""} ${meta.DateTime?.value || ""}`;
  const match = raw.match(/\b(1[89]\d{2}|20\d{2})\b/);
  return match ? Number(match[1]) : new Date().getFullYear();
}

function inferCategory(categories, title, description) {
  const hay = `${categories} ${title} ${description}`.toLowerCase();
  if (/(animation|animated|cartoon)/.test(hay)) return "Animation";
  if (/(documentar|newsreel|interview)/.test(hay)) return "Documentary";
  if (/(horror|ghost|haunt)/.test(hay)) return "Horror";
  if (/(comedy|funny|humou?r)/.test(hay)) return "Comedy";
  if (/(music|concert|performance)/.test(hay)) return "Music";
  if (/(history|historical|archive)/.test(hay)) return "History";
  if (/(science|space|nature|wildlife)/.test(hay)) return "Documentary";
  return "Documentary";
}

function pickProgressiveSource(info) {
  const derivatives = Array.isArray(info.derivatives) ? info.derivatives : [];
  const playable = derivatives.filter((d) => {
    const type = String(d.type || "").toLowerCase();
    return (
      type.includes("mp4") ||
      type.includes("quicktime") ||
      type.includes("webm") ||
      type.includes("ogg")
    );
  });
  if (!playable.length) {
    return { url: info.url || "", mimeType: info.mime || "", format: "mp4" };
  }

  // Prefer H.264 MP4, then WebM/OGG, then QuickTime. Browsers play WebM far
  // more reliably than the legacy MPEG-4 QuickTime derivatives Commons exposes.
  const score = (d) => {
    const type = String(d.type || "").toLowerCase();
    const key = String(d.transcodekey || "").toLowerCase();
    let s = 0;
    if (type.includes("mp4") && /h264|avc/.test(type)) s += 100;
    else if (key.includes("mp4")) s += 80;
    else if (type.includes("webm")) s += 70;
    else if (type.includes("ogg")) s += 50;
    else if (type.includes("mp4")) s += 40;
    else if (type.includes("quicktime")) s += 20;
    const height = Number(d.height) || Number((key.match(/(\d{3,4})p/) || [])[1]) || 0;
    return s + height / 100;
  };

  const best = [...playable].sort((a, b) => score(b) - score(a))[0];
  const mime = String(best.type || "").split(";")[0].trim();
  return {
    url: best.src || info.url || "",
    mimeType: mime || info.mime || "",
    format: "mp4", // any progressive (non-HLS) source
  };
}

function mapPage(page) {
  const info = (page.videoinfo && page.videoinfo[0]) || null;
  if (!info) return null;
  const meta = info.extmetadata || {};

  const title = stripHtml(meta.ObjectName?.value || page.title.replace(/^File:/i, "").replace(/\.[^.]+$/, ""));
  const description = stripHtml(meta.ImageDescription?.value || meta.Credit?.value || "");
  const creator = stripHtml(meta.Artist?.value || meta.Attribution?.value || "");
  const license = classifyLicense({
    name: meta.LicenseShortName?.value || meta.UsageTerms?.value,
    url: meta.LicenseUrl?.value,
    usageTerms: meta.UsageTerms?.value,
  });

  // Commons' own attribution template wins when present.
  const attribution =
    stripHtml(meta.Attribution?.value) ||
    buildAttribution({
      title,
      creator,
      providerLabel: PROVIDER_LABEL,
      license,
      sourceUrl: info.descriptionurl,
    });

  const videoSource = pickProgressiveSource(info);
  const categories = meta.Categories?.value || "";
  const sourceUrl = info.descriptionurl || `https://commons.wikimedia.org/?curid=${page.pageid}`;

  const warnings = [];
  if (!license.commercialUseAllowed) {
    warnings.push(license.reason || "License is not confirmed to allow commercial streaming.");
  }
  if (license.requiresAttribution) {
    warnings.push("Attribution is required. Keep the credit line visible on the title page.");
  }
  if (license.shareAlike) {
    warnings.push("Share-alike obligations apply to adaptations of this work.");
  }
  if (!videoSource.url) warnings.push("No playable video file was found.");

  return {
    provider: PROVIDER,
    providerLabel: PROVIDER_LABEL,
    externalId: String(page.pageid),
    title,
    description,
    year: parseYear(meta),
    duration: formatDuration(info.duration),
    language: "English",
    category: inferCategory(categories, title, description),
    poster: info.thumburl || "",
    backdrop: info.thumburl || "",
    trailerUrl: "",
    video: {
      playbackUrl: videoSource.url,
      hlsUrl: "",
      format: videoSource.url ? videoSource.format : "none",
      mimeType: videoSource.mimeType,
      hostingProvider: PROVIDER,
      available: Boolean(videoSource.url),
    },
    source: {
      provider: PROVIDER,
      externalId: String(page.pageid),
      sourceUrl,
      metadataSource: `Wikimedia Commons MediaWiki API (page ${page.pageid})`,
      attribution,
      discoveredAt: new Date(),
    },
    license,
    creator,
    commercialUseAllowed: license.commercialUseAllowed,
    requiresAttribution: license.requiresAttribution,
    warnings,
    rightsNote:
      "Wikimedia Commons records the uploader-declared license. Verify the file page and keep the attribution before publishing.",
  };
}

async function searchWikimedia({ query = "", limit = 12 } = {}) {
  const q = String(query || "").trim() || DEFAULT_QUERY;
  const max = Math.min(Math.max(Number(limit) || 12, 1), 40);
  const url =
    `${API}?action=query&format=json&origin=*` +
    `&generator=search&gsrnamespace=6&gsrlimit=${max}` +
    `&gsrsearch=${encodeURIComponent(`${q} filetype:video`)}` +
    "&prop=videoinfo&viprop=url|size|mime|extmetadata|derivatives&viurlwidth=480";

  const data = await fetchJson(url);
  const pages = Object.values(data.query?.pages || {});
  const items = pages
    .map(mapPage)
    .filter(Boolean)
    .sort((a, b) => Number(b.externalId) - Number(a.externalId));

  return {
    provider: PROVIDER,
    providerLabel: PROVIDER_LABEL,
    query: q,
    items,
    total: items.length,
    notice:
      "Commons licenses come from the uploader's file page. Commercial use is only claimed when the declared license proves it.",
  };
}

async function investigateWikimedia({ externalId, title } = {}) {
  let lookup = "";
  if (title) lookup = `titles=${encodeURIComponent(title.startsWith("File:") ? title : `File:${title}`)}`;
  else if (externalId) lookup = `pageids=${encodeURIComponent(externalId)}`;
  else throw new Error("A Wikimedia page id or file title is required.");

  const url =
    `${API}?action=query&format=json&origin=*&${lookup}` +
    "&prop=videoinfo&viprop=url|size|mime|extmetadata|derivatives&viurlwidth=480";

  const data = await fetchJson(url);
  const page = Object.values(data.query?.pages || {})[0];
  if (!page || page.missing !== undefined) throw new Error("Wikimedia file not found.");
  const item = mapPage(page);
  if (!item) throw new Error("This Wikimedia page has no video file.");
  return item;
}

module.exports = { PROVIDER, PROVIDER_LABEL, searchWikimedia, investigateWikimedia };
