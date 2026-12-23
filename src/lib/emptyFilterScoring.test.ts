import { beforeEach, describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  analyzeArrayDelta,
  resetEmptyFilterCache,
  scoreWithoutPositiveFilter,
} from "./emptyFilterScoring";

function makeResult(title: string, seeders = 100): JackettSearchResult {
  return {
    Title: title,
    Seeders: seeders,
    Leechers: 10,
    Size: 1_000_000_000,
    IndexerId: "tracker-a",
    Link: "",
    InfoHash: "",
    Year: 2024,
    Details: "",
  };
}

describe("emptyFilterScoring", () => {
  beforeEach(() => {
    resetEmptyFilterCache();
  });

  it("analyzes append-only and sparse-replacement array deltas", () => {
    const a = makeResult("Movie A");
    const b = makeResult("Movie B");
    const c = makeResult("Movie C");
    const bUpdated = makeResult("Movie B v2");

    expect(analyzeArrayDelta([], [a])).toBeNull();
    expect(analyzeArrayDelta([a, b], [a])).toBeNull();
    expect(analyzeArrayDelta([a, b], [a, b, c])).toEqual({
      replacedIndices: [],
      appendStart: 2,
    });
    expect(analyzeArrayDelta([a, b, c], [a, bUpdated, c])).toEqual({
      replacedIndices: [1],
      appendStart: 3,
    });
  });

  it("scores results without Fuse.js and applies exclusions across incremental updates", () => {
    const r1 = makeResult("Dune Part Two 2160p", 500);
    const r2 = makeResult("Dune Part Two CAM", 50);
    const r3 = makeResult("Dune Part Two 1080p", 200);

    const first = scoreWithoutPositiveFilter([r1, r2], ["cam"], "dune");
    expect(first.map((r) => r.Title)).toEqual(["Dune Part Two 2160p"]);
    expect(first[0]?.Relevance).toBeGreaterThan(0);

    const second = scoreWithoutPositiveFilter([r1, r2, r3], ["cam"], "dune");
    expect(second.map((r) => r.Title)).toEqual([
      "Dune Part Two 2160p",
      "Dune Part Two 1080p",
    ]);
  });
});
