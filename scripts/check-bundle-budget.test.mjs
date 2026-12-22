import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  checkLazyClosure,
  collectStaticImportClosure,
  findChunkByPrefix,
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
});
