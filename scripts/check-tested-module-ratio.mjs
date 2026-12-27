#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SCAN_DIRS = [path.join(ROOT, "src"), path.join(ROOT, "functions")];
const MIN_RATIO = 0.7;

const EXCLUDED_FILES = new Set([
  "src/main.tsx",
  "src/vite-env.d.ts",
  "src/test-data.ts",
]);

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

function isProductionModule(relPath) {
  if (!relPath.startsWith("src/") && !relPath.startsWith("functions/")) {
    return false;
  }
  if (!/\.(ts|tsx)$/.test(relPath)) return false;
  if (/\.test\.(ts|tsx)$/.test(relPath)) return false;
  if (EXCLUDED_FILES.has(relPath)) return false;
  if (relPath.startsWith("src/test/")) return false;
  if (relPath.startsWith("src/types/")) return false;
  if (relPath.endsWith("/types.ts")) return false;
  return true;
}

const EXTERNAL_TEST_MAP = new Map([
  ["functions/api/[[path]].ts", "src/lib/apiProxy.test.ts"],
  ["functions/mcp.ts", "src/lib/mcpProxy.test.ts"],
]);

function hasSiblingTest(relPath) {
  const mappedTest = EXTERNAL_TEST_MAP.get(relPath);
  if (mappedTest && fs.existsSync(path.join(ROOT, mappedTest))) {
    return true;
  }
  const base = relPath.replace(/\.(ts|tsx)$/, "");
  return (
    fs.existsSync(path.join(ROOT, `${base}.test.ts`)) ||
    fs.existsSync(path.join(ROOT, `${base}.test.tsx`))
  );
}

function parseDiffBaseArg(argv) {
  const idx = argv.indexOf("--diff-base");
  if (idx === -1) return null;
  const ref = argv[idx + 1];
  if (!ref || ref.startsWith("--")) {
    console.error("FAIL: --diff-base requires a git ref argument.");
    process.exit(1);
  }
  return ref;
}

function getAddedFilesSince(diffBase) {
  const added = new Set();
  const runGit = (args) =>
    execFileSync("git", args, { cwd: ROOT, encoding: "utf8" })
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

  for (const file of runGit([
    "diff",
    "--name-only",
    "--diff-filter=A",
    `${diffBase}...HEAD`,
  ])) {
    added.add(file);
  }
  for (const file of runGit([
    "diff",
    "--name-only",
    "--diff-filter=A",
    "--cached",
  ])) {
    added.add(file);
  }
  for (const file of runGit(["ls-files", "--others", "--exclude-standard"])) {
    added.add(file);
  }

  return Array.from(added)
    .filter((relPath) => fs.existsSync(path.join(ROOT, relPath)))
    .sort();
}

const allFiles = SCAN_DIRS.flatMap((dir) => walk(dir)).map((abs) =>
  path.relative(ROOT, abs).split(path.sep).join("/")
);
const prodModules = allFiles.filter(isProductionModule).sort();
const testedModules = prodModules.filter(hasSiblingTest);

const total = prodModules.length;
const tested = testedModules.length;
const ratio = total === 0 ? 1 : tested / total;
const pct = (ratio * 100).toFixed(1);

console.log(
  `Tested module ratio: ${tested}/${total} (${pct}%) [floor: ${(MIN_RATIO * 100).toFixed(0)}%]`
);

if (ratio < MIN_RATIO) {
  console.error(
    `FAIL: Tested module ratio ${pct}% is below the required ${(MIN_RATIO * 100).toFixed(0)}% floor.`
  );
  process.exit(1);
}

const diffBase = parseDiffBaseArg(process.argv.slice(2));
if (diffBase) {
  const addedFiles = getAddedFilesSince(diffBase);
  const addedProdModules = addedFiles.filter(isProductionModule);
  const missingTests = addedProdModules.filter((file) => !hasSiblingTest(file));

  console.log(
    `New production modules since ${diffBase}: ${addedProdModules.length} (${missingTests.length} missing sibling test)`
  );

  if (missingTests.length > 0) {
    console.error(
      "FAIL: Newly added production modules must include a sibling .test.ts or .test.tsx file:"
    );
    for (const file of missingTests) {
      console.error(`  - ${file}`);
    }
    process.exit(1);
  }
}
