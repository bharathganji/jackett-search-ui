import { ESLint } from "eslint";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  LEGACY_COMPLEXITY_ALLOWLIST,
  STRICT_COMPLEXITY_MAX,
  STRICT_FUNCTION_LINES_MAX,
  toEslintFilePatterns,
} from "./eslint-legacy-allowlist.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

async function main() {
  const seen = new Set();
  const duplicates = [];
  const missing = [];
  const existing = [];

  for (const relPath of LEGACY_COMPLEXITY_ALLOWLIST) {
    if (seen.has(relPath)) {
      duplicates.push(relPath);
      continue;
    }
    seen.add(relPath);

    const absPath = path.resolve(ROOT, relPath);
    if (!fs.existsSync(absPath)) {
      missing.push(relPath);
      continue;
    }
    existing.push(relPath);
  }

  const eslint = new ESLint({
    cwd: ROOT,
    overrideConfig: [
      {
        files: toEslintFilePatterns(existing),
        rules: {
          complexity: ["error", { max: STRICT_COMPLEXITY_MAX }],
          "max-lines-per-function": [
            "error",
            {
              max: STRICT_FUNCTION_LINES_MAX,
              skipBlankLines: true,
              skipComments: true,
            },
          ],
        },
      },
    ],
  });

  const results = existing.length > 0 ? await eslint.lintFiles(existing) : [];
  const stale = [];

  for (const result of results) {
    const relPath = path.relative(ROOT, result.filePath).replace(/\\/g, "/");
    const hasStrictViolation = result.messages.some(
      (msg) =>
        msg.severity === 2 &&
        (msg.ruleId === "complexity" || msg.ruleId === "max-lines-per-function")
    );
    if (!hasStrictViolation) {
      stale.push(relPath);
    }
  }

  if (duplicates.length > 0 || missing.length > 0 || stale.length > 0) {
    if (duplicates.length > 0) {
      console.error(
        `ESLint allowlist check FAILED: ${duplicates.length} duplicate entries:\n` +
          duplicates.map((f) => `  - ${f}`).join("\n")
      );
    }
    if (missing.length > 0) {
      console.error(
        `ESLint allowlist check FAILED: ${missing.length} missing files:\n` +
          missing.map((f) => `  - ${f}`).join("\n")
      );
    }
    if (stale.length > 0) {
      console.error(
        `ESLint allowlist check FAILED: ${stale.length} file(s) now pass strict defaults (complexity <= ${STRICT_COMPLEXITY_MAX}, max-lines-per-function <= ${STRICT_FUNCTION_LINES_MAX}) and must be removed from scripts/eslint-legacy-allowlist.mjs:\n` +
          stale.map((f) => `  - ${f}`).join("\n")
      );
    }
    process.exit(1);
  }

  console.log(
    `ESLint legacy allowlist check PASSED (${existing.length} verified legacy entries).`
  );
}

main().catch((err) => {
  console.error("ESLint allowlist check failed with error:", err);
  process.exit(1);
});
