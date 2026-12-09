/**
 * Fetch missing trailers from TMDB for every catalogue title.
 *
 * Usage (from server/):
 *   npm run trailers                 # fill only titles with no usable trailer
 *   npm run trailers -- --dry-run    # preview matches, write nothing
 *   npm run trailers -- --all        # refetch and overwrite every trailer
 *   npm run trailers -- --limit=10   # test on the first 10 targets
 *   npm run trailers -- --write-seed # also refresh src/seed/trailers.json
 *
 * Safe to re-run: by default it only touches titles whose `trailerUrl` is
 * empty or not a playable video link.
 */
const path = require("path");
const fs = require("fs");

require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const mongoose = require("mongoose");
const { connectDatabase } = require("../src/config/database");
const Movie = require("../src/models/Movie");
const {
  backfillTrailers,
  getConfiguration,
  isUsableTrailerUrl,
} = require("../src/services/trailers");

const args = process.argv.slice(2);
const hasFlag = (name) => args.includes(`--${name}`);
const getValue = (name) => {
  const prefix = `--${name}=`;
  const entry = args.find((arg) => arg.startsWith(prefix));
  return entry ? entry.slice(prefix.length) : "";
};

async function writeSeedMap() {
  const docs = await Movie.find({}).select("title year trailerUrl").lean();
  const entries = docs
    .filter((doc) => isUsableTrailerUrl(doc.trailerUrl))
    .map((doc) => ({ title: doc.title, year: doc.year, trailerUrl: doc.trailerUrl }))
    .sort((a, b) => String(a.title).localeCompare(String(b.title)));

  const outPath = path.join(__dirname, "..", "src", "seed", "trailers.json");
  fs.writeFileSync(outPath, `${JSON.stringify(entries, null, 2)}\n`, "utf8");
  console.log(`Seed trailer map written: ${outPath} (${entries.length} entries)`);
}

async function main() {
  const dryRun = hasFlag("dry-run");
  const overwrite = hasFlag("all");
  const limit = Number(getValue("limit")) || 0;

  await connectDatabase();

  try {
    const configuration = await getConfiguration();
    console.log(
      `TMDB ready · image base ${configuration.imageBaseUrl} · poster sizes ${configuration.posterSizes.join(", ")}`
    );
  } catch (err) {
    console.warn(`TMDB configuration unavailable: ${err.message}`);
  }

  const summary = await backfillTrailers({
    dryRun,
    overwrite,
    onlyMissing: !overwrite,
    limit,
    onProgress: (snapshot, doc, result) => {
      const done = `${snapshot.processed}/${snapshot.targeted}`;
      if (result.status === "updated") {
        console.log(`[${done}] ✓ ${doc.title} (${doc.year}) → ${result.trailerUrl}`);
      } else if (result.status === "not_found") {
        console.log(`[${done}] · ${doc.title} (${doc.year}) — no trailer found`);
      } else {
        console.log(`[${done}] ✗ ${doc.title} (${doc.year}) — ${result.error}`);
      }
    },
  });

  console.log("");
  console.log(
    `${summary.dryRun ? "Preview" : "Backfill"} complete: ${summary.updated} updated, ` +
      `${summary.skipped} not found, ${summary.failed} failed, ${summary.targeted} targeted ` +
      `of ${summary.total} titles. Missing trailers remaining: ${summary.missingAfter}.`
  );

  if (!dryRun && hasFlag("write-seed")) {
    await writeSeedMap();
  }
}

main()
  .catch((err) => {
    console.error("Trailer backfill failed:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
