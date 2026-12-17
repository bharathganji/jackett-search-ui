import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import * as searchUtils from "@/lib/searchUtils";
import {
  DEFAULT_FACET_FILTERS,
  type JackettSearchResult,
} from "@/types/search";

import { useFilteredResults } from "./useFilteredResults";

const sampleResults: JackettSearchResult[] = [
  {
    Title: "Ubuntu 24.04 LTS Desktop 1080p x264",
    Link: "magnet:?xt=1",
    InfoHash: "1",
    Seeders: 50,
    Leechers: 5,
    Size: 4_000_000_000,
    IndexerId: "1337x",
    Year: 2024,
    Details: "https://example.com/1",
    DownloadVolumeFactor: 0,
  },
  {
    Title: "Fedora 40 Workstation 2160p HEVC",
    Link: "magnet:?xt=2",
    InfoHash: "2",
    Seeders: 200,
    Leechers: 12,
    Size: 12_000_000_000,
    IndexerId: "yts",
    Year: 2023,
    Details: "https://example.com/2",
    DownloadVolumeFactor: 1,
  },
  {
    Title: "Dead Torrent 720p",
    Link: "magnet:?xt=3",
    InfoHash: "3",
    Seeders: 0,
    Leechers: 1,
    Size: 800_000_000,
    IndexerId: "yts",
    Year: 2022,
    Details: "https://example.com/3",
  },
];

describe("useFilteredResults", () => {
  it("filters by indexer, sorts by field, and passes skipSort: true to avoid double sorting", () => {
    const fuzzySpy = vi.spyOn(searchUtils, "advancedFuzzySearch");

    const { result } = renderHook(() =>
      useFilteredResults({
        results: sampleResults,
        filter: "",
        searchQuery: "linux",
        selectedIndexerFilters: ["1337x"],
        sortField: "Seeders",
        sortDirection: "desc",
      })
    );

    expect(result.current.totalResults).toBe(1);
    expect(result.current.sortedResults[0]?.IndexerId).toBe("1337x");
    expect(fuzzySpy).toHaveBeenCalledWith(expect.any(Array), "", "linux", {
      skipSort: true,
    });

    fuzzySpy.mockRestore();
  });

  it("applies structured facet filters and exposes availableYears and hasFreeleech", () => {
    const { result } = renderHook(() =>
      useFilteredResults({
        results: sampleResults,
        filter: "",
        searchQuery: "linux",
        selectedIndexerFilters: [],
        facets: {
          ...DEFAULT_FACET_FILTERS,
          hideDead: true,
          minSeeders: 20,
          qualities: ["2160p"],
          codecs: ["HEVC"],
          sizePreset: "gt10",
        },
        sortField: "Seeders",
        sortDirection: "desc",
      })
    );

    expect(result.current.availableYears).toEqual([2024, 2023, 2022]);
    expect(result.current.hasFreeleech).toBe(true);
    expect(result.current.totalResults).toBe(1);
    expect(result.current.sortedResults[0]?.Title).toContain("Fedora 40");
  });

  it("filters by freeleech and year facets", () => {
    const { result } = renderHook(() =>
      useFilteredResults({
        results: sampleResults,
        filter: "",
        searchQuery: "linux",
        selectedIndexerFilters: [],
        facets: {
          ...DEFAULT_FACET_FILTERS,
          freeleechOnly: true,
          year: 2024,
        },
        sortField: "Seeders",
        sortDirection: "desc",
      })
    );

    expect(result.current.totalResults).toBe(1);
    expect(result.current.sortedResults[0]?.InfoHash).toBe("1");
  });

  it("does not re-run advancedFuzzySearch when only sortField or sortDirection changes", () => {
    const fuzzySpy = vi.spyOn(searchUtils, "advancedFuzzySearch");
    const emptyIndexerFilters: string[] = [];

    const { result, rerender } = renderHook(
      ({
        sortField,
        sortDirection,
      }: {
        sortField: "Seeders" | "Size" | "Title";
        sortDirection: "asc" | "desc";
      }) =>
        useFilteredResults({
          results: sampleResults,
          filter: "",
          searchQuery: "linux",
          selectedIndexerFilters: emptyIndexerFilters,
          sortField,
          sortDirection,
        }),
      {
        initialProps: {
          sortField: "Seeders" as "Seeders" | "Size" | "Title",
          sortDirection: "desc" as "asc" | "desc",
        },
      }
    );

    expect(fuzzySpy).toHaveBeenCalledTimes(1);
    expect(result.current.sortedResults[0]?.Seeders).toBe(200);

    // Flip sort direction
    rerender({ sortField: "Seeders", sortDirection: "asc" });
    expect(fuzzySpy).toHaveBeenCalledTimes(1);
    expect(result.current.sortedResults[0]?.Seeders).toBe(0);

    // Change sort field
    rerender({ sortField: "Title", sortDirection: "asc" });
    expect(fuzzySpy).toHaveBeenCalledTimes(1);
    expect(result.current.sortedResults[0]?.Title).toContain("Dead");

    fuzzySpy.mockRestore();
  });

  it("computes live cross-filtered facetCounts and hides video facets on non-video results", () => {
    const bookResults: JackettSearchResult[] = [
      {
        Title: "Clean Architecture (EPUB)",
        Link: "magnet:?xt=book1",
        InfoHash: "book1",
        Seeders: 30,
        Leechers: 2,
        Size: 12_000_000,
        IndexerId: "mam",
        Year: 2017,
        Details: "",
        Category: [7020],
        CategoryDesc: "Books/EBook",
      },
    ];

    const { result: bookHook } = renderHook(() =>
      useFilteredResults({
        results: bookResults,
        filter: "",
        searchQuery: "clean architecture",
        selectedIndexerFilters: [],
        sortField: "Seeders",
        sortDirection: "desc",
      })
    );

    expect(bookHook.current.hasVideoFacets).toBe(false);
    expect(bookHook.current.facetCounts.sizePreset.lt2).toBe(1);

    const { result: videoHook } = renderHook(() =>
      useFilteredResults({
        results: sampleResults,
        filter: "",
        searchQuery: "linux",
        selectedIndexerFilters: [],
        sortField: "Seeders",
        sortDirection: "desc",
      })
    );

    expect(videoHook.current.hasVideoFacets).toBe(true);
    expect(videoHook.current.facetCounts.qualities["2160p"]).toBe(1);
    expect(videoHook.current.facetCounts.qualities["1080p"]).toBe(1);
    expect(videoHook.current.facetCounts.codecs["HEVC"]).toBe(1);
    expect(videoHook.current.facetCounts.freeleech).toBe(1);
  });

  it("promotes matching mirrors when filtering by indexer on grouped results", () => {
    const grouped: JackettSearchResult = {
      Title: "Dune.Part.Two.2024.2160p.REMUX.HEVC",
      Link: "https://tracker-fl.example/1.torrent",
      InfoHash: "sharedhash",
      Seeders: 40,
      Leechers: 3,
      Size: 50_000_000_000,
      IndexerId: "tracker-fl",
      Year: 2024,
      Details: "",
      DownloadVolumeFactor: 0,
      mirrors: [
        {
          Title: "Dune.Part.Two.2024.2160p.REMUX.HEVC",
          Link: "https://tracker-fl.example/1.torrent",
          InfoHash: "sharedhash",
          Seeders: 40,
          Leechers: 3,
          Size: 50_000_000_000,
          IndexerId: "tracker-fl",
          Year: 2024,
          Details: "",
          DownloadVolumeFactor: 0,
        },
        {
          Title: "Dune.Part.Two.2024.2160p.REMUX.HEVC",
          Link: "https://tracker-fast.example/1.torrent",
          InfoHash: "sharedhash",
          Seeders: 300,
          Leechers: 15,
          Size: 50_000_000_000,
          IndexerId: "tracker-fast",
          Year: 2024,
          Details: "",
          DownloadVolumeFactor: 1,
        },
      ],
    };

    const { result } = renderHook(() =>
      useFilteredResults({
        results: [grouped],
        filter: "",
        searchQuery: "dune",
        selectedIndexerFilters: ["tracker-fast"],
        sortField: "Seeders",
        sortDirection: "desc",
      })
    );

    expect(result.current.totalResults).toBe(1);
    expect(result.current.sortedResults[0]?.IndexerId).toBe("tracker-fast");
    expect(result.current.sortedResults[0]?.Seeders).toBe(300);
    expect(result.current.sortedResults[0]?.mirrors).toHaveLength(2);
  });
});
