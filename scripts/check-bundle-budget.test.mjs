import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  LAZY_CLOSURE_RULES,
  MAX_TOTAL_JS_CHUNKS,
  RESULTS_TABLE_FORBIDDEN_CHUNKS,
  checkLazyClosure,
  collectStaticImportClosure,
  findChunkByPrefix,
  runBundleBudgetCheck,
} from "./check-bundle-budget.mjs";

const tempDirs = [];

function makeTempAssetsDir(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bundle-budget-test-"));
  tempDirs.push(dir);
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), content, "utf8");
  }
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("check-bundle-budget helpers", () => {
  it("traverses static imports recursively from the Vite build manifest and handles cycles", () => {
    const manifest = {
      "src/Modal.tsx": {
        file: "assets/Modal-aaa.js",
        imports: ["_shared-bbb.js", "_vendor-ccc.js"],
      },
      "_shared-bbb.js": {
        file: "assets/shared-bbb.js",
        imports: ["_leaf-ddd.js", "src/Modal.tsx"],
      },
      "_leaf-ddd.js": {
        file: "assets/leaf-ddd.js",
      },
      "_vendor-ccc.js": {
        file: "assets/vendor-ccc.js",
      },
    };

    const closure = collectStaticImportClosure("Modal-aaa.js", manifest);
    expect(closure).toEqual([
      "Modal-aaa.js",
      "shared-bbb.js",
      "vendor-ccc.js",
      "leaf-ddd.js",
    ]);
  });

  it("fails explicitly when a monitored chunk prefix is missing", () => {
    const assetsDir = makeTempAssetsDir({
      "index-123.js": "console.log('hi');",
    });

    expect(findChunkByPrefix("KeyboardShortcutsModal", assetsDir)).toBeNull();

    const result = checkLazyClosure({
      chunkPrefix: "KeyboardShortcutsModal",
      forbiddenChunks: ["ResultsTable"],
      maxClosureGzipKiB: 10,
      manifest: {},
      assetsDir,
      preloadedBasenames: new Set(["index-123.js"]),
    });

    expect(result.chunkFile).toBeNull();
    expect(result.errors).toEqual([
      expect.stringContaining(
        'Monitored lazy chunk prefix "KeyboardShortcutsModal" not found'
      ),
    ]);
  });

  it("detects forbidden chunks and forbidden markers in the static closure", () => {
    const assetsDir = makeTempAssetsDir({
      "KeyboardShortcutsModal-aaa.js": "export const a = 1;",
      "ResultsTable-bbb.js": "export const secret = '/search/stream';",
    });
    const manifest = {
      "src/KeyboardShortcutsModal.tsx": {
        file: "assets/KeyboardShortcutsModal-aaa.js",
        imports: ["_ResultsTable-bbb.js"],
      },
      "_ResultsTable-bbb.js": {
        file: "assets/ResultsTable-bbb.js",
      },
    };

    const result = checkLazyClosure({
      chunkPrefix: "KeyboardShortcutsModal",
      forbiddenChunks: ["ResultsTable"],
      forbiddenMarkers: ["/search/stream"],
      maxClosureGzipKiB: 50,
      manifest,
      assetsDir,
      preloadedBasenames: new Set(),
    });

    expect(result.errors).toHaveLength(2);
    expect(result.errors[0]).toContain("ResultsTable-bbb.js");
    expect(result.errors[1]).toContain("/search/stream");
  });

  it("enforces non-preloaded gzipped closure size caps while excluding preloaded chunks", () => {
    // High-entropy pseudo-random text so gzip stays > 1 KiB
    const largeChunk = Array.from(
      { length: 400 },
      (_, i) => `export const v${i} = "${(i * 2654435761).toString(36)}";`
    ).join("\n");
    const assetsDir = makeTempAssetsDir({
      "vendor-pre.js": largeChunk.repeat(4),
      "Drawer-aaa.js": largeChunk,
    });
    const manifest = {
      "src/Drawer.tsx": {
        file: "assets/Drawer-aaa.js",
        imports: ["_vendor-pre.js"],
      },
      "_vendor-pre.js": {
        file: "assets/vendor-pre.js",
      },
    };

    const failResult = checkLazyClosure({
      chunkPrefix: "Drawer",
      forbiddenChunks: [],
      maxClosureGzipKiB: 0.5,
      manifest,
      assetsDir,
      preloadedBasenames: new Set(["vendor-pre.js"]),
    });
    expect(failResult.nonPreloadedFiles).toEqual(["Drawer-aaa.js"]);
    expect(failResult.errors).toEqual([
      expect.stringContaining("exceeds budget of 0.5 KiB"),
    ]);

    const passResult = checkLazyClosure({
      chunkPrefix: "Drawer",
      forbiddenChunks: [],
      maxClosureGzipKiB: 10,
      manifest,
      assetsDir,
      preloadedBasenames: new Set(["vendor-pre.js"]),
    });
    expect(passResult.errors).toEqual([]);
  });

  it("enforces maxNonPreloadedChunks on lazy closures while ignoring preloaded chunks", () => {
    const assetsDir = makeTempAssetsDir({
      "vendor-pre.js": "export const v = 1;",
      "Drawer-aaa.js": "export const a = 1;",
      "helperA-bbb.js": "export const b = 2;",
      "helperB-ccc.js": "export const c = 3;",
    });
    const manifest = {
      "src/Drawer.tsx": {
        file: "assets/Drawer-aaa.js",
        imports: ["_vendor-pre.js", "_helperA-bbb.js", "_helperB-ccc.js"],
      },
      "_vendor-pre.js": { file: "assets/vendor-pre.js" },
      "_helperA-bbb.js": { file: "assets/helperA-bbb.js" },
      "_helperB-ccc.js": { file: "assets/helperB-ccc.js" },
    };

    const failResult = checkLazyClosure({
      chunkPrefix: "Drawer",
      forbiddenChunks: [],
      maxClosureGzipKiB: 50,
      maxNonPreloadedChunks: 2,
      manifest,
      assetsDir,
      preloadedBasenames: new Set(["vendor-pre.js"]),
    });
    expect(failResult.nonPreloadedFiles).toHaveLength(3);
    expect(failResult.errors).toEqual([
      expect.stringContaining("spans 3 chunks, exceeding budget of 2 chunks"),
    ]);

    const passResult = checkLazyClosure({
      chunkPrefix: "Drawer",
      forbiddenChunks: [],
      maxClosureGzipKiB: 50,
      maxNonPreloadedChunks: 3,
      manifest,
      assetsDir,
      preloadedBasenames: new Set(["vendor-pre.js"]),
    });
    expect(passResult.errors).toEqual([]);
  });

  it("fails runBundleBudgetCheck when total JS chunks exceed MAX_TOTAL_JS_CHUNKS", () => {
    const distDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "bundle-budget-dist-")
    );
    tempDirs.push(distDir);
    const assetsDir = path.join(distDir, "assets");
    const viteDir = path.join(distDir, ".vite");
    fs.mkdirSync(assetsDir, { recursive: true });
    fs.mkdirSync(viteDir, { recursive: true });

    fs.writeFileSync(
      path.join(distDir, "index.html"),
      '<script type="module" src="/assets/index-111.js"></script>',
      "utf8"
    );
    fs.writeFileSync(
      path.join(assetsDir, "index-111.js"),
      "export const entry = 1;",
      "utf8"
    );
    for (let i = 0; i < MAX_TOTAL_JS_CHUNKS; i += 1) {
      fs.writeFileSync(
        path.join(assetsDir, `extra${i}-abc.js`),
        `export const x = ${i};`,
        "utf8"
      );
    }
    fs.writeFileSync(
      path.join(viteDir, "manifest.json"),
      JSON.stringify({
        "index.html": { file: "assets/index-111.js" },
      }),
      "utf8"
    );

    const { errors, totalJsChunks } = runBundleBudgetCheck(distDir);
    expect(totalJsChunks).toBe(MAX_TOTAL_JS_CHUNKS + 1);
    expect(errors).toContainEqual(
      expect.stringContaining(
        `Total JS chunk count (${MAX_TOTAL_JS_CHUNKS + 1}) exceeds budget of ${MAX_TOTAL_JS_CHUNKS} chunks.`
      )
    );
  });

  it("monitors CategoryFilterPopoverBody, StructuredSearchInputs, and SearchPipelineController lazy closures", () => {
    const byPrefix = new Map(
      LAZY_CLOSURE_RULES.map((rule) => [rule.chunkPrefix, rule])
    );

    const categoryRule = byPrefix.get("CategoryFilterPopoverBody");
    expect(categoryRule).toBeDefined();
    expect(categoryRule.forbiddenChunks).toEqual(
      expect.arrayContaining([
        "search-vendor",
        "fuzzySearch",
        "search-stream",
        "search-core",
      ])
    );
    expect(categoryRule.maxClosureGzipKiB).toBeLessThanOrEqual(10);

    const structuredRule = byPrefix.get("StructuredSearchInputs");
    expect(structuredRule).toBeDefined();
    expect(structuredRule.forbiddenChunks).toEqual(
      expect.arrayContaining([
        "search-vendor",
        "fuzzySearch",
        "search-stream",
        "search-core",
      ])
    );
    expect(structuredRule.maxClosureGzipKiB).toBeLessThanOrEqual(10);

    const pipelineRule = byPrefix.get("SearchPipelineController");
    expect(pipelineRule).toBeDefined();
    expect(pipelineRule.forbiddenChunks).toEqual(
      expect.arrayContaining(["search-vendor", "fuzzySearch"])
    );
    expect(pipelineRule.maxClosureGzipKiB).toBeLessThanOrEqual(49);

    expect(RESULTS_TABLE_FORBIDDEN_CHUNKS).toEqual(
      expect.arrayContaining(["modal-core", "downloadClientApi"])
    );
  });

  it("fails checkLazyClosure when pre-search popovers or SearchPipelineController pull forbidden chunks", () => {
    const assetsDir = makeTempAssetsDir({
      "CategoryFilterPopoverBody-aaa.js": "export const c = 1;",
      "SearchPipelineController-bbb.js": "export const p = 1;",
      "ResultsTable-ccc.js": "export const r = 1;",
      "search-stream-ddd.js": "export const s = 1;",
      "search-vendor-eee.js": "export const v = 1;",
      "modal-core-fff.js": "export const m = 1;",
      "downloadClientApi-ggg.js": "export const d = 1;",
    });
    const manifest = {
      "src/CategoryFilterPopoverBody.tsx": {
        file: "assets/CategoryFilterPopoverBody-aaa.js",
        imports: ["_search-stream-ddd.js"],
      },
      "src/SearchPipelineController.tsx": {
        file: "assets/SearchPipelineController-bbb.js",
        imports: ["_search-vendor-eee.js"],
      },
      "src/ResultsTable.tsx": {
        file: "assets/ResultsTable-ccc.js",
        imports: ["_modal-core-fff.js", "_downloadClientApi-ggg.js"],
      },
      "_search-stream-ddd.js": { file: "assets/search-stream-ddd.js" },
      "_search-vendor-eee.js": { file: "assets/search-vendor-eee.js" },
      "_modal-core-fff.js": { file: "assets/modal-core-fff.js" },
      "_downloadClientApi-ggg.js": { file: "assets/downloadClientApi-ggg.js" },
    };

    const byPrefix = new Map(
      LAZY_CLOSURE_RULES.map((rule) => [rule.chunkPrefix, rule])
    );

    const categoryResult = checkLazyClosure({
      ...byPrefix.get("CategoryFilterPopoverBody"),
      manifest,
      assetsDir,
      preloadedBasenames: new Set(),
    });
    expect(categoryResult.errors).toEqual([
      expect.stringContaining("search-stream-ddd.js"),
    ]);

    const pipelineResult = checkLazyClosure({
      ...byPrefix.get("SearchPipelineController"),
      manifest,
      assetsDir,
      preloadedBasenames: new Set(),
    });
    expect(pipelineResult.errors).toEqual([
      expect.stringContaining("search-vendor-eee.js"),
    ]);

    const resultsTableResult = checkLazyClosure({
      ...byPrefix.get("ResultsTable"),
      manifest,
      assetsDir,
      preloadedBasenames: new Set(),
    });
    expect(resultsTableResult.errors).toEqual([
      expect.stringContaining("modal-core-fff.js, downloadClientApi-ggg.js"),
    ]);
  });
});
