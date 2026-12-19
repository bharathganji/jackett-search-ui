import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../..");
const COMPONENTS_DIR = path.join(ROOT, "src", "components");
const INDEX_CSS_PATH = path.join(ROOT, "src", "index.css");

const RAW_STATUS_COLOR_REGEX =
  /\b(?:text|bg|border)-(?:emerald|green|amber|yellow|blue|red|orange)-[0-9]{2,3}(?:\/[0-9]{1,3})?\b/g;

const ALLOWLIST = new Set(["src/components/results/HighlightedTitle.tsx"]);

function walkTsxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkTsxFiles(full));
    } else if (
      entry.name.endsWith(".tsx") &&
      !entry.name.endsWith(".test.tsx")
    ) {
      out.push(full);
    }
  }
  return out;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    [r, g, b] = [c, x, 0];
  } else if (h < 120) {
    [r, g, b] = [x, c, 0];
  } else if (h < 180) {
    [r, g, b] = [0, c, x];
  } else if (h < 240) {
    [r, g, b] = [0, x, c];
  } else if (h < 300) {
    [r, g, b] = [x, 0, c];
  } else {
    [r, g, b] = [c, 0, x];
  }
  return [r + m, g + m, b + m];
}

function relativeLuminance(r: number, g: number, b: number): number {
  const lin = (v: number) =>
    v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(
  hsl1: [number, number, number],
  hsl2: [number, number, number]
): number {
  const l1 = relativeLuminance(...hslToRgb(...hsl1));
  const l2 = relativeLuminance(...hslToRgb(...hsl2));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function parseCssThemeTokens(css: string) {
  const parseBlock = (
    selector: string
  ): Record<string, [number, number, number]> => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
    const tokens: Record<string, [number, number, number]> = {};
    if (!match?.[1]) return tokens;
    for (const line of match[1].split("\n")) {
      const m = line.match(
        /--([a-z0-9-]+)\s*:\s*([0-9.]+)\s+([0-9.]+)%\s+([0-9.]+)%/i
      );
      if (m) {
        tokens[m[1]!] = [Number(m[2]), Number(m[3]), Number(m[4])];
      }
    }
    return tokens;
  };
  return {
    light: parseBlock(":root"),
    dark: parseBlock(".dark"),
  };
}

describe("statusColorGuard", () => {
  it("forbids raw Tailwind status color classes in src/components (outside allowlist)", () => {
    const violations: string[] = [];
    for (const file of walkTsxFiles(COMPONENTS_DIR)) {
      const rel = path.relative(ROOT, file).split(path.sep).join("/");
      if (ALLOWLIST.has(rel)) continue;
      const content = fs.readFileSync(file, "utf8");
      const matches = content.match(RAW_STATUS_COLOR_REGEX);
      if (matches && matches.length > 0) {
        violations.push(`${rel}: ${Array.from(new Set(matches)).join(", ")}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("verifies semantic status token pairs meet WCAG 2.2 AA contrast in light and dark themes", () => {
    const css = fs.readFileSync(INDEX_CSS_PATH, "utf8");
    const themes = parseCssThemeTokens(css);

    const textPairs: Array<[string, string]> = [
      ["badge-info-foreground", "badge-info"],
      ["badge-info-foreground", "background"],
      ["badge-info-foreground", "card"],
      ["badge-success-foreground", "badge-success"],
      ["badge-success-soft-foreground", "badge-success-soft"],
      ["badge-warning-foreground", "badge-warning"],
      ["badge-warning-soft-foreground", "badge-warning-soft"],
      ["badge-warning-soft-foreground", "card"],
      ["destructive-foreground", "destructive"],
    ];

    const iconPairs: Array<[string, string]> = [
      ["badge-success", "background"],
      ["badge-success", "card"],
      ["badge-warning", "background"],
      ["badge-warning", "card"],
    ];

    for (const [themeName, tokens] of Object.entries(themes)) {
      for (const [fg, bg] of textPairs) {
        expect(tokens[fg], `${themeName}: missing --${fg}`).toBeDefined();
        expect(tokens[bg], `${themeName}: missing --${bg}`).toBeDefined();
        const ratio = contrastRatio(tokens[fg]!, tokens[bg]!);
        expect(
          ratio,
          `${themeName}: --${fg} on --${bg} contrast ${ratio.toFixed(2)} < 4.5`
        ).toBeGreaterThanOrEqual(4.5);
      }

      for (const [fg, bg] of iconPairs) {
        expect(tokens[fg], `${themeName}: missing --${fg}`).toBeDefined();
        expect(tokens[bg], `${themeName}: missing --${bg}`).toBeDefined();
        const ratio = contrastRatio(tokens[fg]!, tokens[bg]!);
        expect(
          ratio,
          `${themeName}: --${fg} on --${bg} contrast ${ratio.toFixed(2)} < 3.0`
        ).toBeGreaterThanOrEqual(3.0);
      }
    }
  });
});
