/**
 * License classification for external discovery.
 *
 * IMPORTANT: a public URL is NOT a license. This module only classifies an
 * explicit license string/URL. Anything it cannot prove is marked
 * commercialUseAllowed: false and status "needs_review" — never publishable
 * until an administrator records evidence.
 */

const NON_COMMERCIAL = /\b(nc|non[\s-]?commercial)\b/i;
const NO_DERIVATIVES = /\b(nd|no[\s-]?deriv(ative)?s?)\b/i;
const SHARE_ALIKE = /\b(sa|share[\s-]?alike)\b/i;
const ATTRIBUTION = /\b(by|attribution)\b/i;
const PUBLIC_DOMAIN = /(public[\s-]?domain|\bcc0\b|creativecommons\.org\/publicdomain|zero\/1\.0|pdm)/i;
const CREATIVE_COMMONS = /(creativecommons\.org\/licenses|creativecommons\.org\/publicdomain|cc[\s-]?by)/i;
const GFDL = /(gfdl|gnu free documentation)/i;
const PROPRIETARY = /(all rights reserved|proprietary|copyright(?!\s*expired))/i;

function stripHtml(value) {
  return String(value == null ? "" : value)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * @param {{ name?: string, url?: string, usageTerms?: string, rights?: string }} input
 */
function classifyLicense(input = {}) {
  const name = stripHtml(input.name || input.usageTerms || "");
  const url = String(input.url || "").trim();
  const rights = stripHtml(input.rights || "");
  const haystack = `${name} ${url} ${rights}`.trim();

  if (!haystack) {
    return {
      name: "Unverified",
      url: "",
      commercialUseAllowed: false,
      requiresAttribution: false,
      shareAlike: false,
      status: "needs_review",
      reason: "No explicit license or distribution-rights statement was found.",
    };
  }

  if (PUBLIC_DOMAIN.test(haystack)) {
    return {
      name: name || "Public domain",
      url,
      commercialUseAllowed: true,
      requiresAttribution: false,
      shareAlike: false,
      status: "needs_review", // still needs an admin to confirm the source
      reason: "Public domain / CC0 — commercial use is allowed. Confirm the item really is the licensed work.",
    };
  }

  const isCc = CREATIVE_COMMONS.test(haystack) || /^cc[\s-]?/i.test(name);
  const isGfdl = GFDL.test(haystack);

  if (NON_COMMERCIAL.test(haystack)) {
    return {
      name: name || "Non-commercial license",
      url,
      commercialUseAllowed: false,
      requiresAttribution: ATTRIBUTION.test(haystack),
      shareAlike: SHARE_ALIKE.test(haystack),
      status: "rejected",
      reason: "Non-commercial (NC) terms forbid use on a paid subscription platform.",
    };
  }

  if (NO_DERIVATIVES.test(haystack)) {
    return {
      name: name || "No-derivatives license",
      url,
      commercialUseAllowed: false,
      requiresAttribution: ATTRIBUTION.test(haystack),
      shareAlike: SHARE_ALIKE.test(haystack),
      status: "rejected",
      reason: "No-derivatives (ND) terms conflict with transcoding for streaming delivery.",
    };
  }

  if (isCc || isGfdl || /(cc[\s-]?by|creative commons)/i.test(name)) {
    const requiresAttribution = ATTRIBUTION.test(haystack) || isCc || isGfdl;
    return {
      name: name || "Creative Commons",
      url,
      commercialUseAllowed: true,
      requiresAttribution,
      shareAlike: SHARE_ALIKE.test(haystack) || isGfdl,
      status: "needs_review",
      reason: requiresAttribution
        ? "Commercial use is allowed with attribution"
            + (SHARE_ALIKE.test(haystack) || isGfdl ? " and share-alike obligations." : ".")
        : "Commercial use appears to be allowed.",
    };
  }

  if (PROPRIETARY.test(haystack)) {
    return {
      name: name || "All rights reserved",
      url,
      commercialUseAllowed: false,
      requiresAttribution: false,
      shareAlike: false,
      status: "rejected",
      reason: "All-rights-reserved material cannot be redistributed without a separate license.",
    };
  }

  return {
    name: name || "Unrecognised license",
    url,
    commercialUseAllowed: false,
    requiresAttribution: false,
    shareAlike: false,
    status: "needs_review",
    reason: "License could not be proven to allow commercial streaming; manual verification required.",
  };
}

/**
 * Build the attribution string that must remain visible when the license
 * requires it (CC BY / CC BY-SA / GFDL). Stored on the movie record.
 */
function buildAttribution({ title, creator, providerLabel, license, sourceUrl }) {
  const parts = [];
  if (title) parts.push(`"${title}"`);
  if (creator) parts.push(`by ${creator}`);
  if (providerLabel) parts.push(`via ${providerLabel}`);
  if (license && license.name) parts.push(`licensed under ${license.name}`);
  if (license && license.url) parts.push(license.url);
  if (sourceUrl) parts.push(sourceUrl);
  return parts.join(" ");
}

module.exports = { classifyLicense, buildAttribution, stripHtml };
