import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { BUILT_IN_QUALITY_PROFILES } from "@/lib/qualityProfiles";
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

  it("preserves sortedResults reference when qualityProfiles change only on inactive profiles, label/description, or non-BestMatch sort", () => {
    const emptyFilters: string[] = [];
    const baseWeights = BUILT_IN_QUALITY_PROFILES[0]!.weights;
    const activeProfile = {
      id: "custom-active",
      label: "Active",
      shortLabel: "Active",
      description: "Initial",
      builtIn: false,
      weights: baseWeights,
    };
    const inactiveProfile = {
      id: "custom-inactive",
      label: "Inactive",
      shortLabel: "Inactive",
      description: "Initial",
      builtIn: false,
      weights: { ...baseWeights, freeleech: 15 },
    };

    const { result, rerender } = renderHook(
      ({
        qualityProfiles,
        sortField,
      }: {
        qualityProfiles: (typeof activeProfile)[];
        sortField: "BestMatch" | "Seeders";
      }) =>
        useFilteredResults({
          results: sampleResults,
          filter: "",
          searchQuery: "dune",
          selectedIndexerFilters: emptyFilters,
          sortField,
          sortDirection: "desc",
          facets: DEFAULT_FACET_FILTERS,
          qualityPreset: "custom-active",
          customQualityProfiles: qualityProfiles,
        }),
      {
        initialProps: {
          qualityProfiles: [activeProfile, inactiveProfile],
          sortField: "BestMatch" as "BestMatch" | "Seeders",
        },
      }
    );

    const initialSorted = result.current.sortedResults;

    // 1. Editing an inactive profile produces a new qualityProfiles array,
    // but activeProfile.weights is unchanged -> sortedResults ref stays identical.
    rerender({
      qualityProfiles: [
        activeProfile,
        { ...inactiveProfile, weights: { ...baseWeights, freeleech: 25 } },
      ],
      sortField: "BestMatch",
    });
    expect(result.current.sortedResults).toBe(initialSorted);

    // 2. Editing only label/description on the active profile keeps weights ref
    // unchanged -> sortedResults ref stays identical.
    rerender({
      qualityProfiles: [
        { ...activeProfile, label: "Renamed", description: "Updated desc" },
        inactiveProfile,
      ],
      sortField: "BestMatch",
    });
    expect(result.current.sortedResults).toBe(initialSorted);

    // 3. When sortField is not BestMatch, even changing active weights does not
    // invalidate sortedResults.
    rerender({
      qualityProfiles: [activeProfile, inactiveProfile],
      sortField: "Seeders",
    });
    const seedersSorted = result.current.sortedResults;
    rerender({
      qualityProfiles: [
        { ...activeProfile, weights: { ...baseWeights, freeleech: 30 } },
        inactiveProfile,
      ],
      sortField: "Seeders",
    });
    expect(result.current.sortedResults).toBe(seedersSorted);
  });

  afterEach(() => {
    vi.doUnmock("../lib/fuzzySearch");
    vi.restoreAllMocks();
  });

  it("hoists prepareFacetFilters to once per filter pass and defers computeFacetCounts and collectAvailableFacets while streaming", async () => {
    const facetMatching = await import("@/lib/facetMatching");
    const facetCountsMod = await import("@/lib/facetCounts");
    const availableFacetsMod = await import("@/lib/availableFacets");
    const prepSpy = vi.spyOn(facetMatching, "prepareFacetFilters");
    const countsSpy = vi.spyOn(facetCountsMod, "computeFacetCounts");
    const availableSpy = vi.spyOn(availableFacetsMod, "collectAvailableFacets");

    const activeFacets = {
      ...DEFAULT_FACET_FILTERS,
      qualities: ["2160p"],
    };
    const emptyFilters: string[] = [];

    const { result, rerender } = renderHook(
      ({
        results,
        isStreaming,
      }: {
        results: JackettSearchResult[];
        isStreaming: boolean;
      }) =>
        useFilteredResults({
          results,
          filter: "",
          searchQuery: "dune",
          selectedIndexerFilters: emptyFilters,
          sortField: "Seeders",
          sortDirection: "desc",
          facets: activeFacets,
          isStreaming,
        }),
      {
        initialProps: {
          results: [] as JackettSearchResult[],
          isStreaming: true,
        },
      }
    );

    prepSpy.mockClear();
    countsSpy.mockClear();
    availableSpy.mockClear();

    // Two streaming batches arrive rapidly while isStreaming=true:
    // computeFacetCounts and collectAvailableFacets are throttled (0 extra calls),
    // while filteredResults calls prepareFacetFilters only once per pass.
    rerender({ results: [sampleResults[0]!], isStreaming: true });
    rerender({ results: sampleResults, isStreaming: true });

    expect(countsSpy).toHaveBeenCalledTimes(0);
    expect(availableSpy).toHaveBeenCalledTimes(0);
    expect(prepSpy).toHaveBeenCalledTimes(2);
    expect(result.current.sortedResults).toHaveLength(1);

    // When streaming ends, both computeFacetCounts and collectAvailableFacets recompute immediately
    rerender({ results: sampleResults, isStreaming: false });
    expect(countsSpy).toHaveBeenCalledTimes(1);
    expect(availableSpy).toHaveBeenCalledTimes(1);

    prepSpy.mockRestore();
    countsSpy.mockRestore();
    availableSpy.mockRestore();
  });

  it("clears rejected fuzzySearch promise, stops loading spinner, falls back to substring filter, and retries on later filter change", async () => {
    vi.resetModules();
    let shouldFail = true;
    const mockFuzzySearch = vi.fn((items: JackettSearchResult[]) => [
      items[0]!,
    ]);

    vi.doMock("../lib/fuzzySearch", () => {
      if (shouldFail) {
        throw new Error("Chunk load failed");
      }
      return {
        advancedFuzzySearch: mockFuzzySearch,
      };
    });

    const freshMod = await import("./useFilteredResults");
    const emptyFilters: string[] = [];

    const { result, rerender } = renderHook(
      ({ filter }: { filter: string }) =>
        freshMod.useFilteredResults({
          results: sampleResults,
          filter,
          searchQuery: "dune",
          selectedIndexerFilters: emptyFilters,
          sortField: "Seeders",
          sortDirection: "desc",
          facets: DEFAULT_FACET_FILTERS,
        }),
      { initialProps: { filter: "remux" } }
    );

    // Chunk import fails -> spinner clears and substring fallback filters to matching row
    await waitFor(() => {
      expect(result.current.isFuzzyLoading).toBe(false);
    });
    expect(result.current.sortedResults).toHaveLength(1);
    expect(result.current.sortedResults[0]?.InfoHash).toBe("hash1");

    // Re-rendering with the same failed filter does not get stuck loading
    rerender({ filter: "remux" });
    expect(result.current.isFuzzyLoading).toBe(false);

    // Changing the filter retries loading the chunk and switches to Fuse.js once resolved
    shouldFail = false;
    rerender({ filter: "2160p" });

    await waitFor(() => {
      expect(mockFuzzySearch).toHaveBeenCalled();
    });
    expect(result.current.isFuzzyLoading).toBe(false);
    expect(result.current.sortedResults).toHaveLength(1);
    expect(result.current.sortedResults[0]?.InfoHash).toBe("hash1");
  });
});
