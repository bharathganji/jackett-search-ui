import { beforeEach, describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  advancedFuzzySearch,
  getFuseBuildCount,
  normalizeSearchResult,
  resetFuseCache,
} from "./searchUtils";

const makeResult = (
  id: number,
  overrides: Partial<JackettSearchResult> = {}
): JackettSearchResult => ({
  Title: `Movie Title ${id} 1080p x265`,
  Link: `magnet:?xt=urn:btih:${id}`,
  InfoHash: `hash-${id}`,
  Seeders: 100 + id,
  Leechers: 10,
  Size: 1024 * 1024 * 1024,
  IndexerId: "1337x",
  Year: 2024,
  Details: `https://example.com/${id}`,
  ...overrides,
});

describe("normalizeSearchResult", () => {
  it("normalizes both PascalCase Year and lowercase year fields", () => {
    const pascal = normalizeSearchResult({
      Title: "Dune Part Two",
      Link: "magnet:?xt=1",
      InfoHash: "abc",
      Seeders: 50,
      Leechers: 5,
      Size: 2000,
      IndexerId: "1337x",
      Year: 2024,
      Details: "https://example.com",
    });

    const lower = normalizeSearchResult({
      Title: "Dune Part Two",
      Link: "magnet:?xt=1",
      InfoHash: "abc",
      Seeders: 50,
      Leechers: 5,
      Size: 2000,
      IndexerId: "1337x",
      year: 2024,
      Details: "https://example.com",
    });

    const missing = normalizeSearchResult({
      Title: "Dune Part Two",
      Link: "magnet:?xt=1",
      InfoHash: null,
      Seeders: 50,
      Leechers: null,
      Size: 2000,
      IndexerId: "1337x",
      Details: "https://example.com",
    });

    expect(pascal?.Year).toBe(2024);
    expect(lower?.Year).toBe(2024);
    expect(missing?.Year).toBeNull();
  });

  it("returns null for invalid payloads without a non-empty Title", () => {
    expect(normalizeSearchResult(null)).toBeNull();
    expect(normalizeSearchResult({ Title: "   " })).toBeNull();
    expect(normalizeSearchResult({ completed: ["a"] })).toBeNull();
  });
});

describe("advancedFuzzySearch incremental indexing and Year handling", () => {
  beforeEach(() => {
    resetFuseCache();
  });

  it("reuses Fuse instance via fuse.add() on append-only streaming batches", () => {
    const batch1 = [makeResult(1), makeResult(2), makeResult(3)];
    const batch2 = [...batch1, makeResult(4), makeResult(5)];
    const batch3 = [...batch2, makeResult(6, { Title: "Special 4K REMUX" })];

    advancedFuzzySearch(batch1, "1080p");
    expect(getFuseBuildCount()).toBe(1);

    advancedFuzzySearch(batch2, "1080p");
    expect(getFuseBuildCount()).toBe(1);

    const incrementalOut = advancedFuzzySearch(batch3, "REMUX");
    expect(getFuseBuildCount()).toBe(1);
    expect(incrementalOut).toHaveLength(1);
    expect(incrementalOut[0]?.Title).toBe("Special 4K REMUX");

    // Verify identical output to a fresh index
    resetFuseCache();
    const freshOut = advancedFuzzySearch(batch3, "REMUX");
    expect(freshOut).toEqual(incrementalOut);
  });

  it("rebuilds Fuse cleanly when results shrink or change prefix", () => {
    const first = [makeResult(1), makeResult(2), makeResult(3)];
    advancedFuzzySearch(first, "1080p");
    expect(getFuseBuildCount()).toBe(1);

    // Shrink (e.g., indexer filter narrowed results)
    const narrowed = [first[0]!];
    advancedFuzzySearch(narrowed, "1080p");
    expect(getFuseBuildCount()).toBe(2);

    // Different prefix (new search)
    const newSearch = [makeResult(10), makeResult(11)];
    advancedFuzzySearch(newSearch, "1080p");
    expect(getFuseBuildCount()).toBe(3);
  });

  it("does not match literal 'undefined' when Year is undefined at runtime", () => {
    const legacyResult = {
      ...makeResult(1),
      Year: undefined as unknown as number | null,
    };

    const matches = advancedFuzzySearch([legacyResult], "undefined");
    expect(matches).toHaveLength(0);
  });

  it("supports skipSort option without dropping results", () => {
    const items = [
      makeResult(1, { Title: "Alpha Movie", Seeders: 10 }),
      makeResult(2, { Title: "Alpha Movie 2024", Seeders: 500 }),
    ];

    const skipped = advancedFuzzySearch(items, "Alpha", undefined, {
      skipSort: true,
    });
    expect(skipped).toHaveLength(2);
    expect(skipped.every((r) => typeof r.Relevance === "number")).toBe(true);
  });
});
