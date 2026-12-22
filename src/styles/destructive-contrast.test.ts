import { readFileSync } from "node:fs";
import { resolve } from "node:path";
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

  it("meets >= 3:1 WCAG SC 1.4.11 contrast for --control-border and --control-border-destructive across light and dark surfaces", () => {
    const surfaces = ["--background", "--card", "--secondary", "--muted"];

    for (const block of [lightBlock, darkBlock]) {
      const controlBorder = extractToken(block, "--control-border");
      const destructiveBorder = extractToken(
        block,
        "--control-border-destructive"
      );
      const destructiveSoft = extractToken(block, "--badge-destructive-soft");

      for (const surface of surfaces) {
        const surfaceColor = extractToken(block, surface);
        expect(
          contrastRatio(controlBorder, surfaceColor)
        ).toBeGreaterThanOrEqual(3.0);
        expect(
          contrastRatio(destructiveBorder, surfaceColor)
        ).toBeGreaterThanOrEqual(3.0);
      }

      expect(
        contrastRatio(destructiveBorder, destructiveSoft)
      ).toBeGreaterThanOrEqual(3.0);
    }
  });

  it("does not use translucent border-border/* or border-destructive/* on interactive .ui-* primitives", () => {
    const primitivesCss = readFileSync(
      resolve(rootDir, "src/styles/ui-primitives.css"),
      "utf8"
    );
    const interactiveSelectors = [
      /\.ui-select-size-pill\s*\{[\s\S]*?\}/g,
      /\.ui-chip-filter(?:-[a-z-]+)?\s*\{[\s\S]*?\}/g,
    ];

    for (const pattern of interactiveSelectors) {
      const matches = primitivesCss.match(pattern) ?? [];
      expect(matches.length).toBeGreaterThan(0);
      for (const rule of matches) {
        expect(rule).not.toMatch(/border-border\/\d+/);
        expect(rule).not.toMatch(/border-destructive\/\d+/);
      }
    }
  });
});
