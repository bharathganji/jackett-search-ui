import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC_ROOT = path.resolve(__dirname, "..");
const TRANSLUCENT_FOCUS_RING_RE =
  /(?:focus(?:-visible)?|focus-within):ring-(?:primary|ring)\/\d+/g;

function walkTsFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTsFiles(full, out);
    } else if (
      /\.(ts|tsx|css)$/.test(entry.name) &&
      !/\.test\./.test(entry.name)
    ) {
      out.push(full);
    }
  }
  return out;
}

describe("Focus ring contrast guardrail", () => {
  it("forbids translucent focus ring classes (ring-primary/* or ring-ring/*) in src/", () => {
    const files = walkTsFiles(SRC_ROOT);
    const violations: string[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const matches = content.match(TRANSLUCENT_FOCUS_RING_RE);
      if (matches) {
        const rel = path.relative(SRC_ROOT, file);
        violations.push(`${rel}: ${matches.join(", ")}`);
      }
    }

    expect(violations).toEqual([]);
  });
});
