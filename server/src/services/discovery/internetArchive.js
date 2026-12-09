/**
 * Internet Archive discovery.
 *
 * Internet Archive items are NOT a blanket source of free movies. Many are
 * user uploads, borrow-only, or have no stated license. This provider:
 *   - searches the public metadata API;
 *   - investigates each item INDIVIDUALLY (files + rights + license);
 *   - marks rights as unverified unless an explicit license/rights field is
 *     present;
 *   - never publishes anything automatically (imports are pending review).
 */

const { fetchJson } = require("./http");
const { classifyLicense, buildAttribution, stripHtml } = require("./license");

const SEARCH_API = "https://archive.org/advancedsearch.php";
const METADATA_API = "https://archive.org/metadata";
const PROVIDER = "internet-archive";
const PROVIDER_LABEL = "Internet Archive";
const DEFAULT_QUERY = "open source film";

const VIDEO_EXT = /\.(mp4|m4v|webm|ogv|ogg|mkv|mov)$/i;

function toArray(value) {
  if (Array.isArray(value)) return value;
  if (value === undefined || value === null || value === "") return [];
  return [value];
}

function firstString(value) {
  const list = toArray(value);
  return list.length ? stripHtml(list[0]) : "";
}

function pickVideoFile(files = []) {
  const candidates = files.filter((file) => {
    if (!file || !file.name) return false;
    if (/__ia_thumb|\.torrent$|_meta\.|files\.xml/i.test(file.name)) return false;
    return VIDEO_EXT.test(file.name) || /(h\.264|mpeg4|matroska|ogg video|webm)/i.test(file.format || "");
  });
  if (!candidates.length) return null;

  const score = (file) => {
    const name = String(file.name).toLowerCase();
    const format = String(file.format || "").toLowerCase();
    let s = 0;
    if (name.endsWith(".mp4")) s += 60;
    else if (name.endsWith(".webm")) s += 40;
    else if (name.endsWith(".ogv") || name.endsWith(".ogg")) s += 30;
    else if (name.endsWith(".mov") || name.endsWith(".m4v")) s += 20;
    else if (name.endsWith(".mkv")) s += 5;
    if (/h\.264/.test(format)) s += 50;
    else if (/mpeg4/.test(format)) s += 30;
    else if (/webm|ogg/.test(format)) s += 20;
    // Prefer smaller access files over huge archival masters.
    const size = Number(file.size) || 0;
    if (size && size < 2_000_000_000) s += 10;
    return s;
  };

  return [...candidates].sort((a, b) => score(b) - score(a))[0];
}

function encodeDownloadUrl(identifier, filename) {
  const safePath = String(filename.split("/").map(encodeURIComponent).join("/"));
  return `https://archive.org/download/${encodeURIComponent(identifier)}/${safePath}`;
}

function parseYear(metadata = {}) {
  const raw = `${metadata.year || ""} ${metadata.date || ""} ${metadata.publicdate || ""}`;
  const match = raw.match(/\b(1[89]\d{2}|20\d{2})\b/);
  return match ? Number(match[1]) : new Date().getFullYear();
}

function inferCategory(metadata = {}, title = "", description = "") {
  const hay = `${toArray(metadata.subject).join(" ")} ${title} ${description}`.toLowerCase();
  if (/(animation|animated|cartoon)/.test(hay)) return "Animation";
  if (/(horror)/.test(hay)) return "Horror";
  if (/(comedy)/.test(hay)) return "Comedy";
  if (/(music|concert)/.test(hay)) return "Music";
  if (/(history|historical|newsreel)/.test(hay)) return "History";
  if (/(drama)/.test(hay)) return "Drama";
  return "Documentary";
}

function buildLicense(metadata = {}, identifier) {
  const licenseurl = firstString(metadata.licenseurl);
  const rights = firstString(metadata.rights);
  const creativecommons = firstString(metadata.creativecommons);
  return classifyLicense({
    name: rights || creativecommons || (licenseurl ? "Creative Commons" : ""),
    url: licenseurl,
    rights,
  });
}

function mapSearchDoc(doc) {
  const identifier = String(doc.identifier || "");
  if (!identifier) return null;
  const title = firstString(doc.title) || identifier;
  const description = firstString(doc.description);
  const creator = firstString(doc.creator);
  const license = buildLicense(doc, identifier);
  const sourceUrl = `https://archive.org/details/${encodeURIComponent(identifier)}`;

  return {
    provider: PROVIDER,
    providerLabel: PROVIDER_LABEL,
    externalId: identifier,
    title,
    description,
    year: parseYear(doc),
    duration: "",
    language: firstString(doc.language) || "English",
    category: inferCategory(doc, title, description),
    poster: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
    backdrop: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
    trailerUrl: "",
    video: {
      playbackUrl: "",
      hlsUrl: "",
      format: "none",
      mimeType: "",
      hostingProvider: PROVIDER,
      available: false,
    },
    source: {
      provider: PROVIDER,
      externalId: identifier,
      sourceUrl,
      metadataSource: `Internet Archive advancedsearch API (identifier ${identifier})`,
      attribution: buildAttribution({
        title,
        creator,
        providerLabel: PROVIDER_LABEL,
        license,
        sourceUrl,
      }),
      discoveredAt: new Date(),
    },
    license,
    creator,
    commercialUseAllowed: license.commercialUseAllowed,
    requiresAttribution: license.requiresAttribution,
    needsInvestigation: true,
    warnings: [
      "Internet Archive items are often user uploads. Open the item and investigate the files, uploader and rights individually before importing.",
      ...(license.commercialUseAllowed
        ? []
        : [license.reason || "No explicit distribution license was found."]),
    ],
    rightsNote:
      "Do not treat public availability as permission. Confirm the uploader's rights and the item's license before commercial use.",
  };
}

async function searchInternetArchive({ query = "", limit = 12 } = {}) {
  const q = String(query || "").trim() || DEFAULT_QUERY;
  const max = Math.min(Math.max(Number(limit) || 12, 1), 40);
  const search = `${q} AND mediatype:(movies)`;
  const params = new URLSearchParams({
    q: search,
    rows: String(max),
    page: "1",
    output: "json",
  });
  ["identifier", "title", "year", "date", "description", "creator", "licenseurl", "rights", "collection", "subject", "language", "creativecommons"]
    .forEach((field) => params.append("fl[]", field));

  const data = await fetchJson(`${SEARCH_API}?${params.toString()}`);
  const docs = data.response?.docs || [];
  const items = docs.map(mapSearchDoc).filter(Boolean);

  return {
    provider: PROVIDER,
    providerLabel: PROVIDER_LABEL,
    query: q,
    items,
    total: items.length,
    notice:
      "Search results are metadata only. Use “Investigate” on each item to inspect its files and rights before importing.",
  };
}

async function investigateInternetArchive({ externalId } = {}) {
  const identifier = String(externalId || "").trim();
  if (!identifier) throw new Error("An Internet Archive identifier is required.");

  const data = await fetchJson(`${METADATA_API}/${encodeURIComponent(identifier)}`);
  if (!data || (!data.metadata && !data.files)) {
    throw new Error("Internet Archive item not found.");
  }

  const metadata = data.metadata || {};
  const files = Array.isArray(data.files) ? data.files : [];
  const title = firstString(metadata.title) || identifier;
  const description = firstString(metadata.description);
  const creator = firstString(metadata.creator);
  const license = buildLicense(metadata, identifier);
  const sourceUrl = `https://archive.org/details/${encodeURIComponent(identifier)}`;
  const isDark = Boolean(data.is_dark || metadata["access-restricted-item"]);
  const videoFile = pickVideoFile(files);
  const videoUrl = videoFile ? encodeDownloadUrl(identifier, videoFile.name) : "";

  const warnings = [];
  if (isDark) {
    warnings.push("This item is access-restricted (borrow-only or dark). It cannot be streamed commercially.");
  }
  if (!videoFile) warnings.push("No downloadable video file was found in this item.");
  if (!license.commercialUseAllowed) {
    warnings.push(license.reason || "Distribution rights are not verified.");
  }
  warnings.push(
    "Verify that the uploader had the right to license this work. Internet Archive hosts user uploads and does not guarantee rights."
  );

  const collection = toArray(metadata.collection).join(", ");

  return {
    provider: PROVIDER,
    providerLabel: PROVIDER_LABEL,
    externalId: identifier,
    identifier,
    title,
    description,
    year: parseYear(metadata),
    duration: firstString(metadata.runtime),
    language: firstString(metadata.language) || "English",
    category: inferCategory(metadata, title, description),
    poster: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
    backdrop: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
    trailerUrl: "",
    video: {
      playbackUrl: videoUrl,
      hlsUrl: "",
      format: videoUrl ? "mp4" : "none",
      mimeType: videoFile ? String(videoFile.format || "") : "",
      fileName: videoFile ? videoFile.name : "",
      fileSize: videoFile ? Number(videoFile.size) || 0 : 0,
      hostingProvider: PROVIDER,
      available: Boolean(videoUrl) && !isDark,
    },
    source: {
      provider: PROVIDER,
      externalId: identifier,
      sourceUrl,
      metadataSource: `Internet Archive metadata API (identifier ${identifier})`,
      attribution: buildAttribution({
        title,
        creator,
        providerLabel: PROVIDER_LABEL,
        license,
        sourceUrl,
      }),
      discoveredAt: new Date(),
    },
    license,
    creator,
    collection,
    files: files
      .filter((f) => VIDEO_EXT.test(f.name || ""))
      .slice(0, 12)
      .map((f) => ({ name: f.name, format: f.format, size: Number(f.size) || 0 })),
    needsInvestigation: false,
    accessRestricted: isDark,
    commercialUseAllowed: license.commercialUseAllowed,
    requiresAttribution: license.requiresAttribution,
    warnings,
    rightsNote:
      "Internet Archive is a host, not a licensor. Keep a link to the item page and the rights evidence with the movie record.",
  };
}

module.exports = {
  PROVIDER,
  PROVIDER_LABEL,
  searchInternetArchive,
  investigateInternetArchive,
};
