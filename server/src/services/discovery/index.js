/**
 * External discovery registry.
 */

const Movie = require("../../models/Movie");
const { escapeRegex, slugify } = require("../../utils/movieVisibility");
const wikimedia = require("./wikimedia");
const internetArchive = require("./internetArchive");
const tmdb = require("./tmdb");

const PROVIDERS = {
  wikimedia: {
    id: "wikimedia",
    label: wikimedia.PROVIDER_LABEL,
    search: wikimedia.searchWikimedia,
    investigate: wikimedia.investigateWikimedia,
    ready: true,
    notice: "Wikimedia Commons — declared free licenses only.",
  },
  "internet-archive": {
    id: "internet-archive",
    label: internetArchive.PROVIDER_LABEL,
    search: internetArchive.searchInternetArchive,
    investigate: internetArchive.investigateInternetArchive,
    ready: true,
    notice: "Internet Archive — investigate every item individually.",
  },
  tmdb: {
    id: "tmdb",
    label: tmdb.PROVIDER_LABEL,
    search: tmdb.searchTmdb,
    investigate: tmdb.investigateTmdb,
    ready: false,
    notice: "TMDB metadata — disabled until commercial authorization is confirmed.",
  },
};

function getProviderStatuses() {
  return Object.values(PROVIDERS).map((provider) => {
    if (provider.id === "tmdb") {
      const status = tmdb.getStatus();
      return {
        id: provider.id,
        label: provider.label,
        ready: status.ready,
        requiresAuthorization: status.requiresAuthorization,
        authorized: status.authorized,
        hasCredentials: status.hasCredentials,
        notice: status.notice,
      };
    }
    return {
      id: provider.id,
      label: provider.label,
      ready: true,
      requiresAuthorization: false,
      notice: provider.notice,
    };
  });
}

function requireProvider(id) {
  const provider = PROVIDERS[id];
  if (!provider) {
    const err = new Error("Unknown discovery provider.");
    err.statusCode = 400;
    throw err;
  }
  return provider;
}

function dedupeKeyFor(provider, externalId) {
  if (!provider || externalId === undefined || externalId === null) return "";
  return `${String(provider).toLowerCase()}:${String(externalId).trim()}`;
}

/**
 * Find an existing catalog record for a candidate. Two checks:
 *  1. the same provider + external id (strong);
 *  2. the same title + year (weak, but catches duplicates across providers
 *     and against the existing hand-curated catalog).
 */
async function findDuplicate({ provider, externalId, title, year }) {
  const checks = [];

  if (provider && externalId) {
    checks.push({ "source.provider": provider, "source.externalId": String(externalId) });
    const key = dedupeKeyFor(provider, externalId);
    if (key) checks.push({ dedupeKey: key });
  }

  if (title) {
    const titleCheck = { title: { $regex: `^${escapeRegex(String(title).trim())}$`, $options: "i" } };
    if (year) titleCheck.year = Number(year);
    checks.push(titleCheck);
  }

  if (!checks.length) return null;
  return Movie.findOne({ $or: checks }).select(
    "title year poster catalogOrigin publication source.provider source.externalId"
  );
}

async function discover({ provider, query, limit }) {
  const impl = requireProvider(provider);
  return impl.search({ query, limit });
}

async function investigate({ provider, externalId, title }) {
  const impl = requireProvider(provider);
  return impl.investigate({ externalId, title });
}

function candidateSlug(item) {
  return slugify(`${item.title || ""}-${item.year || ""}`);
}

module.exports = {
  PROVIDERS,
  getProviderStatuses,
  requireProvider,
  dedupeKeyFor,
  findDuplicate,
  discover,
  investigate,
  candidateSlug,
};
