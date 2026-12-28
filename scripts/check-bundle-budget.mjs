#!/usr/bin/env node
/**
 * Bundle-budget check for the initial landing-page shell and lazy closures.
 *
 * Verifies:
 * 1. Total preloaded JS referenced from dist/index.html is <= 102 KiB gzipped.
 * 2. Entry index-*.js chunk is <= 38 KiB gzipped.
 * 3. None of the deferred secondary subsystems (search pipeline, download client/queue,
 *    quality rules studio, saved/hidden lists, backup/export) leak into index-*.js.
 * 4. Monitored lazy surfaces stay isolated from forbidden chunks/markers and within
 *    their non-preloaded gzipped closure budgets using Vite's build manifest.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

export const MAX_TOTAL_PRELOADED_GZIP_KIB = 102;
export const MAX_ENTRY_GZIP_KIB = 38;
export const MAX_TOTAL_JS_CHUNKS = 70;
export const LOW_HEADROOM_WARN_KIB = 2;

export const SEARCH_SUGGESTIONS_FORBIDDEN_CHUNKS = [
  "watchlistBatchRunner",
  "sseSearchHelpers",
  "resultNormalizer",
  "mirrorGrouping",
  "releaseParser",
  "ResultsTable",
  "virtuoso-vendor",
  "search-vendor",
];

export const SEARCH_SUGGESTIONS_FORBIDDEN_MARKERS = [
  "runWatchlistBatch",
  "/search/stream",
  "summarizeIndexerStatuses",
];

export const KEYBOARD_SHORTCUTS_FORBIDDEN_CHUNKS = [
  "ResultsTable",
  "virtuoso-vendor",
  "search-vendor",
];

export const SAVED_TORRENTS_DRAWER_FORBIDDEN_CHUNKS = [
  "CompareTorrentsModal",
  "TorrentDetailsDrawer",
];

export const DOWNLOADS_QUEUE_DRAWER_FORBIDDEN_CHUNKS = [
  "watchlistBatchRunner",
  "sseSearchHelpers",
  "resultNormalizer",
  "mirrorGrouping",
  "releaseParser",
  "qualityProfiles",
  "torrentInspectApi",
  "TorrentLimitFieldGroup",
  "downloadQueueApi",
  "QueueTorrentFilesPanel",
  "QueueTorrentDiagnosticsPanel",
  "QueueOrganizePopover",
  "DownloadQueueBulkBar",
];

export const RESULTS_TABLE_FORBIDDEN_CHUNKS = [
  "BulkActionBar",
  "TvEpisodeCoverageSection",
  "TvEpisodeCoverageMatrix",
  "diskCapacity",
  "downloadRouting",
  "search-vendor",
  "fuzzySearch",
  "MobileSortBar",
  "ResultsMobileVirtuosoList",
  "EmptyFilterState",
  "SaveSearchForm",
  "TvReleaseFacetStrip",
  "CustomRangePopoverForm",
  "modal-core",
  "downloadClientApi",
];

export const RESULTS_TABLE_FORBIDDEN_MARKERS = [
  "Season Coverage",
  "Bulk selection actions",
];

export const CATEGORY_FILTER_POPOVER_FORBIDDEN_CHUNKS = [
  "search-vendor",
  "fuzzySearch",
  "search-stream",
  "search-core",
];

export const STRUCTURED_SEARCH_INPUTS_FORBIDDEN_CHUNKS = [
  "search-vendor",
  "fuzzySearch",
  "search-stream",
  "search-core",
];

export const SEARCH_PIPELINE_CONTROLLER_FORBIDDEN_CHUNKS = [
  "search-vendor",
  "fuzzySearch",
];

export const LAZY_CLOSURE_RULES = [
  {
    chunkPrefix: "SearchSuggestions",
    forbiddenChunks: SEARCH_SUGGESTIONS_FORBIDDEN_CHUNKS,
    forbiddenMarkers: SEARCH_SUGGESTIONS_FORBIDDEN_MARKERS,
    maxClosureGzipKiB: 10,
    maxNonPreloadedChunks: 6,
  },
  {
    chunkPrefix: "KeyboardShortcutsModal",
    forbiddenChunks: KEYBOARD_SHORTCUTS_FORBIDDEN_CHUNKS,
    forbiddenMarkers: [],
    maxClosureGzipKiB: 10,
    maxNonPreloadedChunks: 6,
  },
  {
    chunkPrefix: "SavedTorrentsDrawer",
    forbiddenChunks: SAVED_TORRENTS_DRAWER_FORBIDDEN_CHUNKS,
    forbiddenMarkers: [],
    maxClosureGzipKiB: 60,
    maxNonPreloadedChunks: 14,
  },
  {
    chunkPrefix: "DownloadsQueueDrawer",
    forbiddenChunks: DOWNLOADS_QUEUE_DRAWER_FORBIDDEN_CHUNKS,
    forbiddenMarkers: [],
    maxClosureGzipKiB: 44,
    maxNonPreloadedChunks: 10,
  },
  {
    chunkPrefix: "ResultsTable",
    forbiddenChunks: RESULTS_TABLE_FORBIDDEN_CHUNKS,
    forbiddenMarkers: RESULTS_TABLE_FORBIDDEN_MARKERS,
    maxClosureGzipKiB: 72,
    maxNonPreloadedChunks: 9,
  },
  {
    chunkPrefix: "CategoryFilterPopoverBody",
    forbiddenChunks: CATEGORY_FILTER_POPOVER_FORBIDDEN_CHUNKS,
    forbiddenMarkers: [],
    maxClosureGzipKiB: 10,
    maxNonPreloadedChunks: 6,
  },
  {
    chunkPrefix: "StructuredSearchInputs",
    forbiddenChunks: STRUCTURED_SEARCH_INPUTS_FORBIDDEN_CHUNKS,
    forbiddenMarkers: [],
    maxClosureGzipKiB: 10,
    maxNonPreloadedChunks: 6,
  },
  {
    chunkPrefix: "SearchPipelineController",
    forbiddenChunks: SEARCH_PIPELINE_CONTROLLER_FORBIDDEN_CHUNKS,
    forbiddenMarkers: [],
    maxClosureGzipKiB: 49,
    maxNonPreloadedChunks: 10,
  },
];

export const FORBIDDEN_ENTRY_MARKERS = [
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
  // Cold-start deferred post-interaction modules (B9)
  "jackett-toast-position",
  "jackett-toast-duration",
  "Search stream ended before completion",
  "Extracted media identifier",
  "Switch to movie",
  "tvPackMode",
];

/**
 * Traverses the static `imports` graph from a Vite build manifest starting from
 * `startFile` (either a basename like `Foo-abc.js` or a manifest `file` like
 * `assets/Foo-abc.js`) and returns all reachable JS chunk basenames.
 */
export function collectStaticImportClosure(startFile, manifest) {
  const byBasename = new Map();
  for (const entry of Object.values(manifest)) {
    if (entry && typeof entry.file === "string") {
      byBasename.set(path.basename(entry.file), entry);
    }
  }

  const startBasename = path.basename(startFile);
  const visited = new Set();
  const queue = [startBasename];

  while (queue.length > 0) {
    const file = queue.shift();
    if (!file || visited.has(file)) continue;
    const entry = byBasename.get(file);
    if (!entry) continue;
    visited.add(file);

    const staticImports = Array.isArray(entry.imports) ? entry.imports : [];
    for (const importKey of staticImports) {
      const targetEntry = manifest[importKey];
      if (!targetEntry || typeof targetEntry.file !== "string") continue;
      const targetBasename = path.basename(targetEntry.file);
      if (!visited.has(targetBasename)) {
        queue.push(targetBasename);
      }
    }
  }

  return Array.from(visited);
}

export function findChunkByPrefix(prefix, assetsDir) {
  if (!fs.existsSync(assetsDir)) return null;
  const files = fs.readdirSync(assetsDir);
  return (
    files.find(
      (file) => file.startsWith(`${prefix}-`) && file.endsWith(".js")
    ) ?? null
  );
}

export function computeNonPreloadedClosureGzipBytes(
  closure,
  preloadedBasenames,
  assetsDir
) {
  let totalBytes = 0;
  const nonPreloadedFiles = [];
  for (const file of closure) {
    if (preloadedBasenames.has(file)) continue;
    const fullPath = path.join(assetsDir, file);
    if (!fs.existsSync(fullPath)) continue;
    const buf = fs.readFileSync(fullPath);
    totalBytes += zlib.gzipSync(buf, { level: 9 }).length;
    nonPreloadedFiles.push(file);
  }
  return { totalBytes, nonPreloadedFiles };
}

export function checkLazyClosure({
  chunkPrefix,
  forbiddenChunks = [],
  forbiddenMarkers = [],
  maxClosureGzipKiB,
  maxNonPreloadedChunks,
  manifest,
  assetsDir,
  preloadedBasenames = new Set(),
}) {
  const errors = [];
  const chunkFile = findChunkByPrefix(chunkPrefix, assetsDir);
  if (!chunkFile) {
    errors.push(
      `Monitored lazy chunk prefix "${chunkPrefix}" not found in ${assetsDir}.`
    );
    return {
      chunkFile: null,
      closure: [],
      nonPreloadedFiles: [],
      nonPreloadedGzipKiB: 0,
      errors,
    };
  }

  const closure = collectStaticImportClosure(chunkFile, manifest);
  if (closure.length === 0) {
    errors.push(
      `Monitored lazy chunk "${chunkFile}" was not found in the Vite build manifest.`
    );
    return {
      chunkFile,
      closure,
      nonPreloadedFiles: [],
      nonPreloadedGzipKiB: 0,
      errors,
    };
  }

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
      .filter((file) => fs.existsSync(path.join(assetsDir, file)))
      .map((file) => fs.readFileSync(path.join(assetsDir, file), "utf8"))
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

  const { totalBytes, nonPreloadedFiles } = computeNonPreloadedClosureGzipBytes(
    closure,
    preloadedBasenames,
    assetsDir
  );
  const nonPreloadedGzipKiB = totalBytes / 1024;

  if (
    typeof maxClosureGzipKiB === "number" &&
    nonPreloadedGzipKiB > maxClosureGzipKiB
  ) {
    errors.push(
      `${chunkFile} non-preloaded static closure (${nonPreloadedGzipKiB.toFixed(2)} KiB gzip across ${nonPreloadedFiles.length} chunks) exceeds budget of ${maxClosureGzipKiB} KiB.`
    );
  }

  if (
    typeof maxNonPreloadedChunks === "number" &&
    nonPreloadedFiles.length > maxNonPreloadedChunks
  ) {
    errors.push(
      `${chunkFile} non-preloaded static closure spans ${nonPreloadedFiles.length} chunks, exceeding budget of ${maxNonPreloadedChunks} chunks.`
    );
  }

  return {
    chunkFile,
    closure,
    nonPreloadedFiles,
    nonPreloadedGzipKiB,
    errors,
  };
}

export function runBundleBudgetCheck(distDir = path.resolve("dist")) {
  const indexHtml = path.join(distDir, "index.html");
  const assetsDir = path.join(distDir, "assets");
  const manifestPath = path.join(distDir, ".vite", "manifest.json");

  if (!fs.existsSync(indexHtml)) {
    throw new Error("dist/index.html not found. Run `npm run build` first.");
  }
  if (!fs.existsSync(manifestPath)) {
    throw new Error(
      "dist/.vite/manifest.json not found. Ensure `build.manifest` is enabled in vite.config.ts."
    );
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const html = fs.readFileSync(indexHtml, "utf8");
  const jsAssets = Array.from(
    new Set(
      [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map(
        (m) => m[1]
      )
    )
  );

  if (jsAssets.length === 0) {
    throw new Error("No preloaded JS assets found in dist/index.html.");
  }

  const preloadedBasenames = new Set(
    jsAssets.map((asset) => path.basename(asset))
  );

  let totalGzipBytes = 0;
  let entryAsset = null;
  let entryGzipKiB = 0;
  let entryContent = "";

  for (const asset of jsAssets) {
    const fullPath = path.join(distDir, asset);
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

  const totalJsChunks = fs.existsSync(assetsDir)
    ? fs.readdirSync(assetsDir).filter((file) => file.endsWith(".js")).length
    : 0;
  console.log(
    `Total JS chunks: ${totalJsChunks} (budget <= ${MAX_TOTAL_JS_CHUNKS})`
  );
  if (totalJsChunks > MAX_TOTAL_JS_CHUNKS) {
    errors.push(
      `Total JS chunk count (${totalJsChunks}) exceeds budget of ${MAX_TOTAL_JS_CHUNKS} chunks.`
    );
  }

  for (const rule of LAZY_CLOSURE_RULES) {
    const result = checkLazyClosure({
      ...rule,
      manifest,
      assetsDir,
      preloadedBasenames,
    });
    if (result.chunkFile) {
      const chunkBudgetNote =
        typeof rule.maxNonPreloadedChunks === "number"
          ? `, <= ${rule.maxNonPreloadedChunks} chunks`
          : "";
      console.log(
        `  [lazy] ${rule.chunkPrefix} (${result.chunkFile}): ${result.nonPreloadedGzipKiB.toFixed(2)} KiB gzip non-preloaded across ${result.nonPreloadedFiles.length} chunks (budget <= ${rule.maxClosureGzipKiB} KiB${chunkBudgetNote})`
      );
    }
    errors.push(...result.errors);
  }

  return { errors, totalGzipKiB, entryGzipKiB, totalJsChunks };
}

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  try {
    const { errors } = runBundleBudgetCheck();
    if (errors.length > 0) {
      console.error("\nBundle budget check FAILED:");
      for (const err of errors) {
        console.error(`  - ${err}`);
      }
      process.exit(1);
    }
    console.log("Bundle budget check PASSED.");
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
