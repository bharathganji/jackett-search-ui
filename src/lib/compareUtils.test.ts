import { describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { computeCompareWinners, formatSeedTimeShort } from "./compareUtils";

function makeItem(
  overrides: Partial<JackettSearchResult>
): JackettSearchResult {
  return {
    Title: "Item",
    IndexerId: "idx",
    Size: 5_000_000_000,
    Seeders: 20,
    Leechers: 5,
    Year: 2024,
    InfoHash: "h1",
    Link: "",
    Details: "",
    ...overrides,
  };
}

describe("compareUtils", () => {
  it("computes winners across seeds, size, age, grabs, volume, minRatio, and minSeedTime", () => {
    const a = makeItem({
      Seeders: 100,
      Size: 10_000_000_000,
      PublishDate: "2025-01-10T00:00:00Z",
      Grabs: 500,
      DownloadVolumeFactor: 0,
      UploadVolumeFactor: 2,
      MinimumRatio: 0.5,
      MinimumSeedTime: 86400,
    });
    const b = makeItem({
      Seeders: 40,
      Size: 4_000_000_000,
      PublishDate: "2025-01-01T00:00:00Z",
      Grabs: 120,
      DownloadVolumeFactor: 1,
      UploadVolumeFactor: 1,
      MinimumRatio: 1.0,
      MinimumSeedTime: 172800,
    });

    const winners = computeCompareWinners([a, b]);
    expect(Array.from(winners.seeds)).toEqual([0]);
    expect(Array.from(winners.size)).toEqual([1]);
    expect(Array.from(winners.age)).toEqual([0]);
    expect(Array.from(winners.grabs)).toEqual([0]);
    expect(Array.from(winners.volume)).toEqual([0]);
    expect(Array.from(winners.minRatio)).toEqual([0]);
    expect(Array.from(winners.minSeedTime)).toEqual([0]);
  });

  it("highlights no winners when all items tie", () => {
    const a = makeItem({ Seeders: 50, Size: 5_000_000_000, Grabs: 100 });
    const b = makeItem({ Seeders: 50, Size: 5_000_000_000, Grabs: 100 });

    const winners = computeCompareWinners([a, b]);
    expect(winners.seeds.size).toBe(0);
    expect(winners.size.size).toBe(0);
    expect(winners.grabs.size).toBe(0);
  });

  it("formats seed time concisely", () => {
    expect(formatSeedTimeShort(null)).toBe("--");
    expect(formatSeedTimeShort(0)).toBe("0h");
    expect(formatSeedTimeShort(3600 * 12)).toBe("12h");
    expect(formatSeedTimeShort(86400 * 3)).toBe("3d");
  });
});
