import { describe, expect, it, vi } from "vitest";

import { normalizeImdbId } from "@/lib/structuredSearch";
import type { JackettSearchResult } from "@/types/search";

import {
  advancedFuzzySearch,
  compareSearchResults,
  getParsedRelease,
  getResultFacetMetadata,
} from "./searchUtils";

function makeResult(
  overrides: Partial<JackettSearchResult> = {}
): JackettSearchResult {
  return {
    Title: "Dune.Part.Two.2024.2160p.WEB-DL.DV.HEVC.Atmos-NTb",
    IndexerId: "1337x",
    Size: 12 * 1024 ** 3,
    Seeders: 100,
    Leechers: 10,
    Year: 2024,
    InfoHash: "hash1",
    Link: "magnet:?xt=urn:btih:hash1",
    Details: "https://example.com/1",
    PublishDate: "2024-03-01T12:00:00Z",
    ...overrides,
  };
}

describe("Wave 11 search performance & IMDb normalization", () => {
  it("normalizes IMDb IDs to canonical 7-to-10-digit tt-prefixed strings and rejects invalid inputs", () => {
    expect(normalizeImdbId(68646)).toBe("tt0068646");
    expect(normalizeImdbId("0068646")).toBe("tt0068646");
    expect(normalizeImdbId("TT133093")).toBe("tt0133093");
    expect(normalizeImdbId("tt12345678")).toBe("tt12345678");
    expect(normalizeImdbId("tt1234567890")).toBe("tt1234567890");
    expect(normalizeImdbId("tt12345678901")).toBe("");
    expect(normalizeImdbId("1234")).toBe("");
    expect(normalizeImdbId("invalid")).toBe("");
    expect(normalizeImdbId(null)).toBe("");
  });

  it("reuses warmed WeakMap parse and facet caches on relevance-only shallow clones from advancedFuzzySearch", () => {
    const source = makeResult();
    const warmedParsed = getParsedRelease(source);
    const warmedFacet = getResultFacetMetadata(source);

    const matched = advancedFuzzySearch([source], "dune");
    expect(matched).toHaveLength(1);
    const clone = matched[0]!;
    expect(clone).not.toBe(source);

    // Alias registry resolves the clone back to source's cached entries
    expect(getParsedRelease(clone)).toBe(warmedParsed);
    expect(getResultFacetMetadata(clone)).toBe(warmedFacet);
  });

  it("reuses cached publishTimestamp in compareSearchResults for PublishDate sorting", () => {
    const items = Array.from({ length: 12 }, (_, idx) =>
      makeResult({
        Title: `Release ${idx}`,
        InfoHash: `hash-${idx}`,
        PublishDate: `2024-01-${String(idx + 1).padStart(2, "0")}T00:00:00Z`,
      })
    );

    const parseSpy = vi.spyOn(Date, "parse");
    const sorted = [...items].sort((a, b) =>
      compareSearchResults(a, b, "PublishDate", "desc")
    );
    expect(sorted[0]!.Title).toBe("Release 11");
    expect(parseSpy.mock.calls.length).toBeLessThanOrEqual(items.length);
    parseSpy.mockRestore();
  });
});
