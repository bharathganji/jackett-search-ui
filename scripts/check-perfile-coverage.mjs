#!/usr/bin/env node
/**
 * Enforces per-file coverage floors from Vitest's json-summary output.
 *
 * Floors:
 * - src/**.{ts,tsx}: lines >= 45%, statements >= 45%, functions >= 35%, branches >= 25%
 * - functions/**.ts: lines >= 80%, statements >= 80%, functions >= 80%, branches >= 70%
 */
import fs from "node:fs";
import path from "node:path";

const SUMMARY_PATH = path.resolve("coverage/coverage-summary.json");

const SRC_THRESHOLDS = {
  lines: 45,
  statements: 45,
  functions: 35,
  branches: 25,
};

const FUNCTIONS_THRESHOLDS = {
  lines: 80,
  statements: 80,
  functions: 80,
  branches: 70,
};

if (!fs.existsSync(SUMMARY_PATH)) {
  console.error(
    `Per-file coverage check FAILED: ${SUMMARY_PATH} not found. Run vitest with --coverage first.`
  );
  process.exit(1);
}

const summary = JSON.parse(fs.readFileSync(SUMMARY_PATH, "utf8"));
const cwd = process.cwd();
const failures = [];
let checkedSrc = 0;
let checkedFunctions = 0;

for (const [rawPath, metrics] of Object.entries(summary)) {
  if (rawPath === "total") continue;
  const relPath = path.relative(cwd, rawPath).replace(/\\/g, "/");

  let thresholds = null;
  if (relPath.startsWith("src/")) {
    thresholds = SRC_THRESHOLDS;
    checkedSrc += 1;
  } else if (relPath.startsWith("functions/")) {
    thresholds = FUNCTIONS_THRESHOLDS;
    checkedFunctions += 1;
  } else {
    continue;
  }

  const fileFailures = [];
  for (const [metric, minPct] of Object.entries(thresholds)) {
    const entry = metrics?.[metric];
    if (entry?.total === 0) continue;
    const pct = entry?.pct;
    if (typeof pct !== "number" || pct < minPct) {
      fileFailures.push(
        `${metric} ${typeof pct === "number" ? pct.toFixed(2) : "N/A"}% < ${minPct}%`
      );
    }
  }

  if (fileFailures.length > 0) {
    failures.push(`${relPath}: ${fileFailures.join(", ")}`);
  }
}

if (checkedSrc === 0 || checkedFunctions === 0) {
  console.error(
    `Per-file coverage check FAILED: expected both src/ and functions/ entries in coverage-summary.json (found ${checkedSrc} src/, ${checkedFunctions} functions/).`
  );
  process.exit(1);
}

if (failures.length > 0) {
  console.error(
    `\nPer-file coverage check FAILED (${failures.length} file${failures.length === 1 ? "" : "s"} below floor):`
  );
  for (const failure of failures) {
    console.error(`  - ${failure}`);
  }
  process.exit(1);
}

console.log(
  `Per-file coverage check PASSED (${checkedSrc} src/ files >= 45/45/35/25 lines/stmts/funcs/branches, ${checkedFunctions} functions/ files >= 80/80/80/70).`
);
