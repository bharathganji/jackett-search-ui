import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/types/search";
import type { JackettSearchResult } from "@/types/search";

import { useFilteredResults } from "./useFilteredResults";

const sampleResults: JackettSearchResult[] = [
  {
    Title: "Dune.2024.2160p.UHD.BluRay.REMUX.HDR.HEVC-FraMeSToR",
    Link: "magnet:?xt=urn:btih:hash1",
    InfoHash: "hash1",
    Seeders: 50,
    Leechers: 5,
    Size: 40 * 1024 ** 3,
    IndexerId: "1337x",
    Year: 2024,
    Details: "https://example.com/1",
  },
  {
    Title: "Dune.2024.1080p.HDCAM.x264-YTS",
    Link: "magnet:?xt=urn:btih:hash2",
    InfoHash: "hash2",
    Seeders: 20,
    Leechers: 2,
    Size: 1.5 * 1024 ** 3,
    IndexerId: "1337x",
    Year: 2024,
    Details: "https://example.com/2",
  },
];

describe("useFilteredResults", () => {
  it("filters releases by releaseRules and respects bypassReleaseRules", () => {
    const { result, rerender } = renderHook(
      ({ bypass }: { bypass: boolean }) =>
        useFilteredResults({
          results: sampleResults,
          filter: "",
          searchQuery: "dune",
          selectedIndexerFilters: [],
          sortField: "Seeders",
          sortDirection: "desc",
          facets: DEFAULT_FACET_FILTERS,
          releaseRules: { blockedGroups: ["YTS"], blockedKeywords: [] },
          bypassReleaseRules: bypass,
        }),
      { initialProps: { bypass: false } }
    );

    expect(result.current.sortedResults).toHaveLength(1);
    expect(result.current.blockedByRulesCount).toBe(1);

    rerender({ bypass: true });
    expect(result.current.sortedResults).toHaveLength(2);
    expect(result.current.blockedByRulesCount).toBe(0);
  });

  it("filters to unseenKeys when newOnly is enabled", () => {
    const { result } = renderHook(() =>
      useFilteredResults({
        results: sampleResults,
        filter: "",
        searchQuery: "dune",
        selectedIndexerFilters: [],
        sortField: "Seeders",
        sortDirection: "desc",
        facets: DEFAULT_FACET_FILTERS,
        newOnly: true,
        unseenKeys: new Set(["hash1"]),
      })
    );

    expect(result.current.sortedResults).toHaveLength(1);
    expect(result.current.sortedResults[0]?.InfoHash).toBe("hash1");
  });

  it("preserves facetCounts reference when liveInfoHashes reference is unchanged", () => {
    const liveInfoHashes = new Set(["hash1"]);
    const emptyFilters: string[] = [];
    const { result, rerender } = renderHook(
      ({ hashes }: { hashes: ReadonlySet<string> }) =>
        useFilteredResults({
          results: sampleResults,
          filter: "",
          searchQuery: "dune",
          selectedIndexerFilters: emptyFilters,
          sortField: "Seeders",
          sortDirection: "desc",
          facets: DEFAULT_FACET_FILTERS,
          liveInfoHashes: hashes,
        }),
      { initialProps: { hashes: liveInfoHashes } }
    );

    const firstFacetCounts = result.current.facetCounts;
    rerender({ hashes: liveInfoHashes });
    expect(result.current.facetCounts).toBe(firstFacetCounts);
  });
});
