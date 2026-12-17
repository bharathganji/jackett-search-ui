import { beforeEach, describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  advancedFuzzySearch,
  createIncrementalMirrorGrouper,
  getFuseBuildCount,
  getResultFacetMetadata,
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

  it("does not mutate the caller's results array when incrementally appending", () => {
    const batch1 = [makeResult(1), makeResult(2)];
    const batch1Snapshot = [...batch1];
    const batch2 = [...batch1, makeResult(3), makeResult(4)];

    advancedFuzzySearch(batch1, "1080p");
    advancedFuzzySearch(batch2, "1080p");

    expect(batch1).toHaveLength(2);
    expect(batch1).toEqual(batch1Snapshot);
  });

  it("reuses prior query results on append-only streaming and matches fresh search on fallback-to-Fuse transitions", () => {
    // Batch 1: no matches -> triggers fallback path (or empty result)
    const batch1 = [
      makeResult(1, { Title: "Unrelated Alpha 720p" }),
      makeResult(2, { Title: "Unrelated Beta 720p" }),
    ];
    const out1 = advancedFuzzySearch(batch1, "REMUX", "movie", {
      skipSort: true,
    });
    expect(out1).toHaveLength(0);

    // Batch 2: appends matching REMUX item -> must transition cleanly and match fresh run
    const batch2 = [
      ...batch1,
      makeResult(3, { Title: "Movie Special 2160p REMUX" }),
    ];
    const out2 = advancedFuzzySearch(batch2, "REMUX", "movie", {
      skipSort: true,
    });
    expect(out2).toHaveLength(1);
    expect(out2[0]?.Title).toBe("Movie Special 2160p REMUX");

    // Batch 3: appends another matching item and a non-matching item
    const batch3 = [
      ...batch2,
      makeResult(4, { Title: "Another 720p" }),
      makeResult(5, { Title: "Movie Director Cut 2160p REMUX" }),
    ];
    const incrementalOut = advancedFuzzySearch(batch3, "REMUX", "movie", {
      skipSort: true,
    });
    expect(getFuseBuildCount()).toBe(1);

    resetFuseCache();
    const freshOut = advancedFuzzySearch(batch3, "REMUX", "movie", {
      skipSort: true,
    });
    expect(incrementalOut.map((r) => r.Title)).toEqual(
      freshOut.map((r) => r.Title)
    );
  });

  it("incrementally scores empty-filter streaming batches and invalidates when scoringQuery changes", () => {
    const batch1 = [
      makeResult(1, { Title: "Ubuntu 24.04 LTS" }),
      makeResult(2, { Title: "Fedora 40" }),
    ];
    const batch2 = [...batch1, makeResult(3, { Title: "Ubuntu 24.04 Server" })];

    const out1 = advancedFuzzySearch(batch1, "", "ubuntu", { skipSort: true });
    expect(out1).toHaveLength(2);
    expect(out1[0]?.Relevance).toBeGreaterThan(out1[1]?.Relevance ?? 0);

    const out2 = advancedFuzzySearch(batch2, "", "ubuntu", { skipSort: true });
    expect(out2).toHaveLength(3);
    expect(getFuseBuildCount()).toBe(0);

    // Changing scoringQuery must re-score all items
    const outFedora = advancedFuzzySearch(batch2, "", "fedora", {
      skipSort: true,
    });
    expect(outFedora[1]?.Relevance).toBeGreaterThan(
      outFedora[0]?.Relevance ?? 0
    );
  });

  it("streams 28 adaptive batches with incremental mirror grouping and keeps Fuse rebuild count at 1", () => {
    const grouper = createIncrementalMirrorGrouper();
    const totalRaw = 2000;
    const rawItems: JackettSearchResult[] = [];

    // 25% mirror rate, 30% hashless
    for (let i = 0; i < totalRaw; i++) {
      const isMirror = i >= 200 && i % 4 === 0;
      const baseId = isMirror ? i - 100 : i;
      const isHashless = baseId % 10 < 3;
      const res = baseId % 2 === 0 ? "1080p" : "2160p";
      rawItems.push(
        makeResult(i, {
          Title: `Movie Title ${baseId} 2024 ${res} BluRay x265-GRP`,
          InfoHash: isHashless ? null : `hash-${baseId}`,
          IndexerId: isMirror ? "tracker-b" : "tracker-a",
          Seeders: isMirror ? 250 + (i % 50) : 50 + (i % 50),
          Size: 4_000_000_000,
          Link: `magnet:?xt=urn:btih:${baseId}-${isMirror ? "b" : "a"}`,
        })
      );
    }

    // Adaptive batch sizes matching useResultBatching: 10, 25, 50, 100
    const batchSizes: number[] = [];
    let acc = 0;
    while (acc < totalRaw) {
      const size = acc < 10 ? 10 : acc < 100 ? 25 : acc < 500 ? 50 : 100;
      batchSizes.push(Math.min(size, totalRaw - acc));
      acc += size;
    }
    expect(batchSizes).toHaveLength(28);

    let offset = 0;
    let prevSnapshot: JackettSearchResult[] = [];
    let lastOut: JackettSearchResult[] = [];

    for (const size of batchSizes) {
      const slice = rawItems.slice(offset, offset + size);
      offset += size;
      const nextSnapshot = grouper.addBatch(slice);

      // Verify all untouched groups kept identical object references
      for (let j = 0; j < prevSnapshot.length; j++) {
        const prevItem = prevSnapshot[j]!;
        const nextItem = nextSnapshot[j]!;
        if (
          (prevItem.mirrors?.length ?? 1) === (nextItem.mirrors?.length ?? 1)
        ) {
          expect(nextItem).toBe(prevItem);
        }
      }

      prevSnapshot = nextSnapshot;
      lastOut = advancedFuzzySearch(nextSnapshot, "1080p", "movie");
    }

    expect(getFuseBuildCount()).toBe(1);

    // Compare against fresh full search on the final snapshot
    resetFuseCache();
    const freshOut = advancedFuzzySearch(prevSnapshot, "1080p", "movie");
    expect(lastOut).toHaveLength(freshOut.length);
    expect(lastOut.map((r) => r.Title)).toEqual(freshOut.map((r) => r.Title));
  });

  it("handles sparse in-place replacements in both positive-filter and empty-filter paths", () => {
    const item1 = makeResult(1, { Title: "Alpha 1080p x265", Seeders: 20 });
    const item2 = makeResult(2, { Title: "Beta 720p x264", Seeders: 30 });
    const item3 = makeResult(3, { Title: "Gamma 1080p x265", Seeders: 40 });
    const batch1 = [item1, item2, item3];

    // Empty-filter path
    const empty1 = advancedFuzzySearch(batch1, "", "alpha", { skipSort: true });
    expect(empty1).toHaveLength(3);

    const item1Updated = { ...item1, Seeders: 900 };
    const batch2 = [item1Updated, item2, item3, makeResult(4)];
    const empty2 = advancedFuzzySearch(batch2, "", "alpha", { skipSort: true });
    expect(empty2).toHaveLength(4);
    expect(empty2[0]?.Seeders).toBe(900);
    expect(empty2[0]?.Relevance).toBeGreaterThan(empty1[0]?.Relevance ?? 0);

    // Positive-filter Fuse path
    resetFuseCache();
    const fuse1 = advancedFuzzySearch(batch1, "1080p");
    expect(getFuseBuildCount()).toBe(1);
    expect(fuse1).toHaveLength(2);

    const fuse2 = advancedFuzzySearch(batch2, "1080p");
    expect(getFuseBuildCount()).toBe(1);
    expect(fuse2).toHaveLength(3);
    expect(fuse2.find((r) => r.InfoHash === "hash-1")?.Seeders).toBe(900);
  });

  it("caches facet metadata per object reference and preserves exact QUALITY_PATTERNS and CODEC_PATTERNS", () => {
    const interlaced = makeResult(1, {
      Title: "Concert.2023.1080i.BluRay.REMUX.AVC-GRP",
      Size: 15 * 1024 ** 3,
      Seeders: 25,
    });
    const meta1 = getResultFacetMetadata(interlaced);
    const meta2 = getResultFacetMetadata(interlaced);

    expect(meta2).toBe(meta1);
    // 1080i must NOT match 1080p quality pattern
    expect(meta1.qualities.has("1080p")).toBe(false);
    // REMUX must match CODEC_PATTERNS
    expect(meta1.codecs.has("REMUX")).toBe(true);
    expect(meta1.codecs.has("x264")).toBe(true);
    expect(meta1.sizePreset).toBe("gt10");
  });
});
