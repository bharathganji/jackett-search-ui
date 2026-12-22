#!/usr/bin/env node
/**
 * Bundle-budget check for the initial landing-page shell.
 *
 * Verifies:
 * 1. Total preloaded JS referenced from dist/index.html is <= 102 KiB gzipped.
 * 2. Entry index-*.js chunk is <= 38 KiB gzipped.
 * 3. None of the deferred secondary subsystems (search pipeline, download client/queue,
 *    quality rules studio, saved/hidden lists, backup/export) leak into index-*.js.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const DIST_DIR = path.resolve("dist");
const INDEX_HTML = path.join(DIST_DIR, "index.html");
const MAX_TOTAL_PRELOADED_GZIP_KIB = 102;
const MAX_ENTRY_GZIP_KIB = 38;
const LOW_HEADROOM_WARN_KIB = 2;
const ASSETS_DIR = path.join(DIST_DIR, "assets");

const SEARCH_SUGGESTIONS_FORBIDDEN_CHUNKS = [
  "watchlistBatchRunner",
  "sseSearchHelpers",
  "resultNormalizer",
  "mirrorGrouping",
  "releaseParser",
  "ResultsTable",
  "virtuoso-vendor",
  "search-vendor",
];

const SEARCH_SUGGESTIONS_FORBIDDEN_MARKERS = [
  "runWatchlistBatch",
  "/search/stream",
  "summarizeIndexerStatuses",
];

const KEYBOARD_SHORTCUTS_FORBIDDEN_CHUNKS = [
  "ResultsTable",
  "virtuoso-vendor",
  "search-vendor",
];

const SAVED_TORRENTS_DRAWER_FORBIDDEN_CHUNKS = [
  "CompareTorrentsModal",
  "TorrentDetailsDrawer",
];

const RESULTS_TABLE_FORBIDDEN_CHUNKS = [
  "BulkActionBar",
  "TvEpisodeCoverageSection",
  "TvEpisodeCoverageMatrix",
  "diskCapacity",
  "downloadRouting",
];

const RESULTS_TABLE_FORBIDDEN_MARKERS = [
  "Season Coverage",
  "Bulk selection actions",
];

const STATIC_IMPORT_RE =
  /(?:import\s+(?:[^"'()]*?\s+from\s+)?|export\s+[^"'()]*?\s+from\s+)["'](\.[^"']+\.js)["']/g;

function collectStaticImportClosure(startFile) {
  const visited = new Set();
  const queue = [startFile];
  while (queue.length > 0) {
    const file = queue.shift();
    if (!file || visited.has(file)) continue;
    const fullPath = path.join(ASSETS_DIR, file);
    if (!fs.existsSync(fullPath)) continue;
    visited.add(file);
    const code = fs.readFileSync(fullPath, "utf8");
    for (const match of code.matchAll(STATIC_IMPORT_RE)) {
      const target = path.basename(match[1]);
      if (!visited.has(target)) {
        queue.push(target);
      }
    }
  }
  return Array.from(visited);
}

function findChunkByPrefix(prefix) {
  if (!fs.existsSync(ASSETS_DIR)) return null;
  const files = fs.readdirSync(ASSETS_DIR);
  return (
    files.find(
      (file) => file.startsWith(`${prefix}-`) && file.endsWith(".js")
    ) ?? null
  );
}

const FORBIDDEN_ENTRY_MARKERS = [
  // Download client & queue subsystem
  "/downloads/clients",
  "/downloads/torrents",
  "jackett-download-client-prefs",
  "jackett-sent-keys",
  "Downloading ",
  // Quality rules studio & hidden releases
  "jackett-custom-quality-profiles",
  "jackett-release-rules",
  "jackett-hidden-releases",
  "Quality & Release Rules Studio",
  // Backup & export utilities
  "jackett-search-backup",
  "jackett-saved-magnets.txt",
  // Search streaming & grouping pipeline
  "/search/stream",
  "summarizeIndexerStatuses",
  // Secondary drawers/modals
  "Close saved torrents drawer",
  "Close torrent details drawer",
  "Close comparison modal",
];

if (!fs.existsSync(INDEX_HTML)) {
  console.error("dist/index.html not found. Run `npm run build` first.");
  process.exit(1);
}

const html = fs.readFileSync(INDEX_HTML, "utf8");
const jsAssets = Array.from(
  new Set(
    [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map((m) => m[1])
  )
);

if (jsAssets.length === 0) {
  console.error("No preloaded JS assets found in dist/index.html.");
  process.exit(1);
}

let totalGzipBytes = 0;
let entryAsset = null;
let entryGzipKiB = 0;
let entryContent = "";

for (const asset of jsAssets) {
  const fullPath = path.join(DIST_DIR, asset);
  const buf = fs.readFileSync(fullPath);
  const gzBytes = zlib.gzipSync(buf, { level: 9 }).length;
  totalGzipBytes += gzBytes;
  const gzKiB = gzBytes / 1024;
  console.log(
    `  ${asset}: ${(buf.length / 1024).toFixed(2)} KiB raw | ${gzKiB.toFixed(2)} KiB gzip`
  );
  if (/^\/assets\/index-[^/]+\.js$/.test(asset)) {
    entryAsset = asset;
    entryGzipKiB = gzKiB;
    entryContent = buf.toString("utf8");
  }
}

const totalGzipKiB = totalGzipBytes / 1024;
console.log(
  `Total preloaded JS: ${totalGzipKiB.toFixed(2)} KiB gzip (budget <= ${MAX_TOTAL_PRELOADED_GZIP_KIB} KiB)`
);

const errors = [];

const headroomKiB = MAX_TOTAL_PRELOADED_GZIP_KIB - totalGzipKiB;
if (totalGzipKiB > MAX_TOTAL_PRELOADED_GZIP_KIB) {
  errors.push(
    `Total preloaded JS (${totalGzipKiB.toFixed(2)} KiB gzip) exceeds budget of ${MAX_TOTAL_PRELOADED_GZIP_KIB} KiB.`
  );
} else if (headroomKiB < LOW_HEADROOM_WARN_KIB) {
  console.warn(
    `WARNING: Landing bundle headroom is low (${headroomKiB.toFixed(2)} KiB remaining out of ${MAX_TOTAL_PRELOADED_GZIP_KIB} KiB budget).`
  );
}

if (!entryAsset) {
  errors.push("Entry index-*.js asset not found in dist/index.html.");
} else if (entryGzipKiB > MAX_ENTRY_GZIP_KIB) {
  errors.push(
    `Entry chunk ${entryAsset} (${entryGzipKiB.toFixed(2)} KiB gzip) exceeds budget of ${MAX_ENTRY_GZIP_KIB} KiB.`
  );
}

const leakedMarkers = FORBIDDEN_ENTRY_MARKERS.filter((marker) =>
  entryContent.includes(marker)
);
if (leakedMarkers.length > 0) {
  errors.push(
    `Secondary subsystem markers leaked into ${entryAsset}: ${leakedMarkers.join(", ")}`
  );
}

const checkLazyClosure = (
  chunkPrefix,
  forbiddenChunks,
  forbiddenMarkers = []
) => {
  const chunkFile = findChunkByPrefix(chunkPrefix);
  if (!chunkFile) return;
  const closure = collectStaticImportClosure(chunkFile);
  const badChunks = closure.filter((file) =>
    forbiddenChunks.some((prefix) => file.startsWith(`${prefix}-`))
  );
  if (badChunks.length > 0) {
    errors.push(
      `${chunkFile} static import closure unexpectedly includes: ${badChunks.join(", ")}`
    );
  }
  if (forbiddenMarkers.length > 0) {
    const closureContents = closure
      .map((file) => fs.readFileSync(path.join(ASSETS_DIR, file), "utf8"))
      .join("\n");
    const badMarkers = forbiddenMarkers.filter((marker) =>
      closureContents.includes(marker)
    );
    if (badMarkers.length > 0) {
      errors.push(
        `${chunkFile} static import closure leaked markers: ${badMarkers.join(", ")}`
      );
    }
  }
};

checkLazyClosure(
  "SearchSuggestions",
  SEARCH_SUGGESTIONS_FORBIDDEN_CHUNKS,
  SEARCH_SUGGESTIONS_FORBIDDEN_MARKERS
);
checkLazyClosure("KeyboardShortcutsModal", KEYBOARD_SHORTCUTS_FORBIDDEN_CHUNKS);
checkLazyClosure("SavedTorrentsDrawer", SAVED_TORRENTS_DRAWER_FORBIDDEN_CHUNKS);
checkLazyClosure(
  "ResultsTable",
  RESULTS_TABLE_FORBIDDEN_CHUNKS,
  RESULTS_TABLE_FORBIDDEN_MARKERS
);

if (errors.length > 0) {
  console.error("\nBundle budget check FAILED:");
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log("Bundle budget check PASSED.");
