#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src");
const MIN_RATIO = 0.55;

const EXCLUDED_FILES = new Set([
  "src/main.tsx",
  "src/vite-env.d.ts",
  "src/test-data.ts",
]);

function walk(dir, out = []) {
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
  if (!/\.(ts|tsx)$/.test(relPath)) return false;
  if (/\.test\.(ts|tsx)$/.test(relPath)) return false;
  if (EXCLUDED_FILES.has(relPath)) return false;
  if (relPath.startsWith("src/test/")) return false;
  if (relPath.startsWith("src/types/")) return false;
  if (relPath.endsWith("/types.ts")) return false;
  return true;
}

function hasSiblingTest(relPath) {
  const base = relPath.replace(/\.(ts|tsx)$/, "");
  return (
    fs.existsSync(path.join(ROOT, `${base}.test.ts`)) ||
    fs.existsSync(path.join(ROOT, `${base}.test.tsx`))
  );
}

const allFiles = walk(SRC_DIR).map((abs) =>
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
