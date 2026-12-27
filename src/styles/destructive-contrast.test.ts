import { readFileSync, readdirSync } from "node:fs";
import { relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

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

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hslA: string, hslB: string): number {
  const parse = (raw: string): [number, number, number] => {
    const match = raw
      .trim()
      .match(/^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/);
    if (!match) throw new Error(`Invalid HSL token: ${raw}`);
    return hslToRgb(Number(match[1]), Number(match[2]), Number(match[3]));
  };
  const lumA = relativeLuminance(parse(hslA));
  const lumB = relativeLuminance(parse(hslB));
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function extractToken(block: string, tokenName: string): string {
  const match = block.match(new RegExp(`${tokenName}:\\s*([^;]+);`));
  if (!match?.[1]) {
    throw new Error(`Missing CSS token ${tokenName}`);
  }
  return match[1].trim();
}

describe("Destructive soft badge WCAG 2.2 AA contrast tokens", () => {
  const rootDir = resolve(__dirname, "..", "..");
  const indexCss = readFileSync(resolve(rootDir, "src/index.css"), "utf8");
  const lightBlock = indexCss.match(/:root\s*\{([\s\S]*?)\}/)?.[1] ?? "";
  const darkBlock = indexCss.match(/\.dark\s*\{([\s\S]*?)\}/)?.[1] ?? "";

  it("meets >= 4.5:1 contrast for rest and hover destructive-soft tokens in light and dark themes", () => {
    const lightBg = extractToken(lightBlock, "--badge-destructive-soft");
    const lightHover = extractToken(
      lightBlock,
      "--badge-destructive-soft-hover"
    );
    const lightFg = extractToken(
      lightBlock,
      "--badge-destructive-soft-foreground"
    );

    const darkBg = extractToken(darkBlock, "--badge-destructive-soft");
    const darkHover = extractToken(darkBlock, "--badge-destructive-soft-hover");
    const darkFg = extractToken(
      darkBlock,
      "--badge-destructive-soft-foreground"
    );

    expect(contrastRatio(lightFg, lightBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(lightFg, lightHover)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(darkFg, darkBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(darkFg, darkHover)).toBeGreaterThanOrEqual(4.5);
  });

  it("meets >= 4.5:1 text contrast and >= 3:1 border contrast for primary-soft tokens in light and dark themes", () => {
    const surfaces = ["--background", "--card", "--secondary", "--muted"];

    for (const block of [lightBlock, darkBlock]) {
      const bg = extractToken(block, "--badge-primary-soft");
      const hover = extractToken(block, "--badge-primary-soft-hover");
      const fg = extractToken(block, "--badge-primary-soft-foreground");
      const border = extractToken(block, "--badge-primary-soft-border");

      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(fg, hover)).toBeGreaterThanOrEqual(4.5);

      for (const surface of surfaces) {
        const surfaceColor = extractToken(block, surface);
        expect(contrastRatio(border, surfaceColor)).toBeGreaterThanOrEqual(3.0);
      }
    }
  });

  it("does not pair translucent bg-destructive/20 with text-destructive in search result badges and pills", () => {
    const files = [
      "src/components/IndexerChips.tsx",
      "src/components/results/BestMatchScorePill.tsx",
      "src/components/results/ResultsFacetToolbar.tsx",
    ];
    for (const relPath of files) {
      const source = readFileSync(resolve(rootDir, relPath), "utf8");
      expect(source).not.toMatch(/bg-destructive\/20/);
    }
  });

  it("meets >= 3:1 WCAG SC 1.4.11 contrast for all 6 --control-border-* tokens across light and dark surfaces", () => {
    const surfaces = ["--background", "--card", "--secondary", "--muted"];
    const controlBorderTokens = [
      "--control-border",
      "--control-border-destructive",
      "--control-border-primary",
      "--control-border-success",
      "--control-border-info",
      "--control-border-warning",
    ];

    for (const block of [lightBlock, darkBlock]) {
      const destructiveBorder = extractToken(
        block,
        "--control-border-destructive"
      );
      const destructiveSoft = extractToken(block, "--badge-destructive-soft");

      for (const tokenName of controlBorderTokens) {
        const borderColor = extractToken(block, tokenName);
        for (const surface of surfaces) {
          const surfaceColor = extractToken(block, surface);
          expect(
            contrastRatio(borderColor, surfaceColor),
            `${tokenName} vs ${surface}`
          ).toBeGreaterThanOrEqual(3.0);
        }
      }

      expect(
        contrastRatio(destructiveBorder, destructiveSoft)
      ).toBeGreaterThanOrEqual(3.0);
    }
  });

  it("uses opaque --control-border and avoids translucent borders on interactive .ui-* primitives", () => {
    const primitivesCss = readFileSync(
      resolve(rootDir, "src/styles/ui-primitives.css"),
      "utf8"
    );
    const controlBorderSelectors = [
      /\.ui-btn-outline\s*\{[\s\S]*?\}/g,
      /\.ui-input\s*\{[\s\S]*?\}/g,
      /\.ui-select\s*\{[\s\S]*?\}/g,
      /\.ui-select-size-pill\s*\{[\s\S]*?\}/g,
      /\.ui-chip-suggestion\s*\{[\s\S]*?\}/g,
      /\.ui-selection-checkbox-input\s*\{[\s\S]*?\}/g,
    ];

    for (const pattern of controlBorderSelectors) {
      const matches = primitivesCss.match(pattern) ?? [];
      expect(matches.length).toBeGreaterThan(0);
      for (const rule of matches) {
        expect(rule).toContain("border-control-border");
        expect(rule).not.toMatch(/border-border\/\d+/);
        expect(rule).not.toMatch(/border-input(?:\/\d+)?\b/);
      }
    }

    const filterChipMatches =
      primitivesCss.match(/\.ui-chip-filter(?:-[a-z-]+)?\s*\{[\s\S]*?\}/g) ??
      [];
    expect(filterChipMatches.length).toBeGreaterThan(0);
    for (const rule of filterChipMatches) {
      expect(rule).not.toMatch(/border-border\/\d+/);
      expect(rule).not.toMatch(/border-destructive\/\d+/);
    }
  });

  it("rejects translucent border-border/*, border-input/*, border-primary/*, or border-destructive/* on interactive JSX elements across src/components", () => {
    const componentsDir = resolve(rootDir, "src/components");
    const tsxFiles: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = resolve(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (
          entry.name.endsWith(".tsx") &&
          !entry.name.endsWith(".test.tsx")
        )
          tsxFiles.push(full);
      }
    };
    walk(componentsDir);

    const interactiveTags = new Set([
      "a",
      "button",
      "input",
      "select",
      "textarea",
      "Button",
      "Input",
      "Select",
      "PopoverTriggerButton",
      "Chip",
    ]);
    const interactiveRoleRe =
      /role\s*=\s*["'](button|tab|switch|checkbox|radio|combobox|menuitem)["']/;
    const translucentBorderRe =
      /\bborder-(?:border|input|primary|destructive)\/\d+\b/g;

    const violations: string[] = [];

    for (const file of tsxFiles) {
      const src = readFileSync(file, "utf8");
      let i = 0;
      while (i < src.length) {
        if (src[i] === "<" && /[A-Za-z]/.test(src[i + 1] ?? "")) {
          const start = i;
          let j = i + 1;
          while (j < src.length && /[A-Za-z0-9_.]/.test(src[j] ?? "")) j++;
          const tag = src.slice(i + 1, j);
          let depth = 0;
          let quote: string | null = null;
          while (j < src.length) {
            const ch = src[j]!;
            if (quote) {
              if (ch === "\\" && quote !== "`") {
                j += 2;
                continue;
              }
              if (ch === quote) quote = null;
              j++;
              continue;
            }
            if (ch === '"' || ch === "'" || ch === "`") {
              quote = ch;
              j++;
              continue;
            }
            if (ch === "{") {
              depth++;
              j++;
              continue;
            }
            if (ch === "}") {
              depth = Math.max(0, depth - 1);
              j++;
              continue;
            }
            if (ch === ">" && depth === 0) {
              j++;
              break;
            }
            j++;
          }
          const openTag = src.slice(start, j);
          if (interactiveTags.has(tag) || interactiveRoleRe.test(openTag)) {
            const matches = openTag.match(translucentBorderRe);
            if (matches) {
              const line = src.slice(0, start).split("\n").length;
              violations.push(
                `${relative(rootDir, file)}:${line} <${tag}> ${matches.join(", ")}`
              );
            }
          }
          i = j;
        } else {
          i++;
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
