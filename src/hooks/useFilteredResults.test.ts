import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import * as searchUtils from "@/lib/searchUtils";
import {
  DEFAULT_FACET_FILTERS,
  type JackettSearchResult,
  type SizePreset,
  type StructuredFacetFilters,
} from "@/types/search";

import {
  AUDIO_FACET_OPTIONS,
  CODEC_FACET_OPTIONS,
  type FacetMatchCounts,
  HDR_FACET_OPTIONS,
  MIN_SEEDER_FACET_OPTIONS,
  QUALITY_FACET_OPTIONS,
  SOURCE_FACET_OPTIONS,
  useFilteredResults,
} from "./useFilteredResults";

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

  it("matches reference 21-pass facetCounts across default, multi-select, year, and combined indexer+freeleech multi-mirror releases", () => {
    const computeReferenceFacetCounts = (
      base: JackettSearchResult[],
      facets: StructuredFacetFilters,
      selectedIndexerFilters: string[]
    ): FacetMatchCounts => {
      const countWith = (override: Partial<StructuredFacetFilters>): number => {
        const candidateFacets: StructuredFacetFilters = {
          ...facets,
          ...override,
        };
        let count = 0;
        for (const item of base) {
          const hasMirrorFilter =
            candidateFacets.freeleechOnly ||
            candidateFacets.hideDead ||
            candidateFacets.minSeeders !== null ||
            (candidateFacets.trackerType !== null &&
              candidateFacets.trackerType !== undefined);
          if (hasMirrorFilter) {
            const promoted = searchUtils.promoteMatchingMirror(
              item,
              selectedIndexerFilters,
              candidateFacets.freeleechOnly,
              {
                hideDead: candidateFacets.hideDead,
                minSeeders: candidateFacets.minSeeders,
                trackerType: candidateFacets.trackerType ?? null,
              }
            );
            if (!promoted) continue;
            if (
              searchUtils.matchesStructuredFacets(promoted, candidateFacets)
            ) {
              count++;
            }
          } else if (
            searchUtils.matchesStructuredFacets(item, candidateFacets)
          ) {
            count++;
          }
        }
        return count;
      };

      const minSeeders: Record<number, number> = {};
      for (const preset of MIN_SEEDER_FACET_OPTIONS) {
        minSeeders[preset] = countWith({ minSeeders: preset });
      }
      const sizePreset: Record<SizePreset, number> = {
        lt2: countWith({ sizePreset: "lt2" }),
        "2to10": countWith({ sizePreset: "2to10" }),
        gt10: countWith({ sizePreset: "gt10" }),
      };
      const qualities: Record<string, number> = {};
      for (const q of QUALITY_FACET_OPTIONS) {
        qualities[q] = countWith({ qualities: [q] });
      }
      const codecs: Record<string, number> = {};
      for (const c of CODEC_FACET_OPTIONS) {
        codecs[c] = countWith({ codecs: [c] });
      }
      const sources: Record<string, number> = {};
      for (const s of SOURCE_FACET_OPTIONS) {
        sources[s] = countWith({ sources: [s] });
      }
      const hdr: Record<string, number> = {};
      for (const h of HDR_FACET_OPTIONS) {
        hdr[h] = countWith({ hdr: [h] });
      }
      const audio: Record<string, number> = {};
      for (const a of AUDIO_FACET_OPTIONS) {
        audio[a] = countWith({ audio: [a] });
      }
      const seasons: Record<number, number> = {};
      const releaseGroups: Record<string, number> = {};
      for (const item of base) {
        const meta = searchUtils.getResultFacetMetadata(item);
        if (meta.seasonNumber !== null && !(meta.seasonNumber in seasons)) {
          const c = countWith({ seasons: [meta.seasonNumber] });
          if (c > 0) seasons[meta.seasonNumber] = c;
        }
        if (meta.releaseGroup && !(meta.releaseGroup in releaseGroups)) {
          const c = countWith({ releaseGroups: [meta.releaseGroup] });
          if (c > 0) releaseGroups[meta.releaseGroup] = c;
        }
      }

      return {
        hideDead: countWith({ hideDead: true }),
        hideInClient: countWith({ hideInClient: true }),
        minSeeders,
        sizePreset,
        qualities,
        codecs,
        sources,
        hdr,
        freeleech: countWith({ freeleechOnly: true }),
        seasons,
        tvMode: {
          pack: countWith({ tvMode: "pack" }),
          episode: countWith({ tvMode: "episode" }),
        },
        audio,
        releaseGroups,
        publishAge: {
          "24h": countWith({ publishAge: "24h" }),
          "7d": countWith({ publishAge: "7d" }),
          "30d": countWith({ publishAge: "30d" }),
          "1y": countWith({ publishAge: "1y" }),
        },
        trackerType: {
          public: countWith({ trackerType: "public" }),
          private: countWith({ trackerType: "private" }),
        },
      };
    };

    const multiMirrorWithDiffSeeders: JackettSearchResult = {
      Title: "Blade.Runner.2049.2017.2160p.BluRay.REMUX.DV.HDR.HEVC-GRP",
      Link: "https://tracker-a.example/br.torrent",
      InfoHash: "br2049",
      Seeders: 80,
      Leechers: 4,
      Size: 15_000_000_000,
      IndexerId: "tracker-a",
      Year: 2017,
      Details: "",
      DownloadVolumeFactor: 1,
      mirrors: [
        {
          Title: "Blade.Runner.2049.2017.2160p.BluRay.REMUX.DV.HDR.HEVC-GRP",
          Link: "https://tracker-a.example/br.torrent",
          InfoHash: "br2049",
          Seeders: 80,
          Leechers: 4,
          Size: 15_000_000_000,
          IndexerId: "tracker-a",
          Year: 2017,
          Details: "",
          DownloadVolumeFactor: 1,
        },
        {
          Title: "Blade.Runner.2049.2017.2160p.BluRay.REMUX.DV.HDR.HEVC-GRP",
          Link: "https://tracker-b.example/br-fl.torrent",
          InfoHash: "br2049",
          Seeders: 8, // lower seeders than tracker-a!
          Leechers: 1,
          Size: 5_000_000_000, // different size preset (2to10 vs gt10)
          IndexerId: "tracker-b",
          Year: 2017,
          Details: "",
          DownloadVolumeFactor: 0,
        },
      ],
    };

    const dataset: JackettSearchResult[] = [
      ...sampleResults,
      multiMirrorWithDiffSeeders,
      {
        Title: "Show.S01E01.2024.1080p.WEB-DL.HDR10+.x264-GRP",
        Link: "https://tracker-a.example/show.torrent",
        InfoHash: "show1",
        Seeders: 35,
        Leechers: 2,
        Size: 3_500_000_000,
        IndexerId: "tracker-a",
        Year: 2024,
        Details: "",
        DownloadVolumeFactor: 0,
      },
      {
        Title: "Interlaced.Broadcast.2024.1080i.HDTV.x264-GRP",
        Link: "https://tracker-b.example/hdtv.torrent",
        InfoHash: "hdtv1",
        Seeders: 0,
        Leechers: 1,
        Size: 1_500_000_000,
        IndexerId: "tracker-b",
        Year: 2024,
        Details: "",
        DownloadVolumeFactor: 1,
      },
    ];

    const scenarios: Array<{
      selectedIndexerFilters: string[];
      facets: StructuredFacetFilters;
    }> = [
      { selectedIndexerFilters: [], facets: DEFAULT_FACET_FILTERS },
      {
        selectedIndexerFilters: [],
        facets: {
          ...DEFAULT_FACET_FILTERS,
          hideDead: true,
          minSeeders: 20,
          qualities: ["2160p", "1080p"],
          codecs: ["HEVC", "REMUX"],
          sources: ["BluRay", "WEB-DL"],
          hdr: ["DV", "HDR10+"],
        },
      },
      {
        selectedIndexerFilters: [],
        facets: {
          ...DEFAULT_FACET_FILTERS,
          year: 2024,
          sizePreset: "2to10",
        },
      },
      {
        selectedIndexerFilters: ["tracker-a", "tracker-b"],
        facets: {
          ...DEFAULT_FACET_FILTERS,
          minSeeders: 20,
          freeleechOnly: false,
        },
      },
      {
        selectedIndexerFilters: ["tracker-a", "tracker-b"],
        facets: {
          ...DEFAULT_FACET_FILTERS,
          sizePreset: "2to10",
          freeleechOnly: false,
        },
      },
      {
        selectedIndexerFilters: ["tracker-a", "tracker-b"],
        facets: {
          ...DEFAULT_FACET_FILTERS,
          minSeeders: 5,
          freeleechOnly: true,
        },
      },
      {
        selectedIndexerFilters: ["tracker-a"],
        facets: {
          ...DEFAULT_FACET_FILTERS,
          freeleechOnly: true,
        },
      },
    ];

    for (const { selectedIndexerFilters, facets } of scenarios) {
      const base =
        selectedIndexerFilters.length > 0
          ? dataset
              .map((r) =>
                searchUtils.promoteMatchingMirror(
                  r,
                  selectedIndexerFilters,
                  false
                )
              )
              .filter((r): r is JackettSearchResult => r !== null)
          : dataset;
      const expected = computeReferenceFacetCounts(
        base,
        facets,
        selectedIndexerFilters
      );

      const { result } = renderHook(() =>
        useFilteredResults({
          results: dataset,
          filter: "",
          searchQuery: "",
          selectedIndexerFilters,
          facets,
          sortField: "Seeders",
          sortDirection: "desc",
        })
      );

      expect(result.current.facetCounts).toEqual(expected);
    }
  });

  it("triggers zero advancedFuzzySearch calls and zero Fuse rebuilds when toggling structured facets", () => {
    searchUtils.resetFuseCache();
    const fuzzySpy = vi.spyOn(searchUtils, "advancedFuzzySearch");
    const emptyIndexers: string[] = [];

    const { rerender } = renderHook(
      ({ facets }: { facets: StructuredFacetFilters }) =>
        useFilteredResults({
          results: sampleResults,
          filter: "1080p",
          searchQuery: "linux",
          selectedIndexerFilters: emptyIndexers,
          facets,
          sortField: "Relevance",
          sortDirection: "desc",
        }),
      { initialProps: { facets: DEFAULT_FACET_FILTERS } }
    );

    expect(fuzzySpy).toHaveBeenCalledTimes(1);
    expect(searchUtils.getFuseBuildCount()).toBe(1);

    // Toggle quality, hideDead, minSeeders, and freeleech facets
    rerender({
      facets: { ...DEFAULT_FACET_FILTERS, qualities: ["1080p"] },
    });
    rerender({
      facets: {
        ...DEFAULT_FACET_FILTERS,
        qualities: ["1080p"],
        hideDead: true,
        minSeeders: 20,
      },
    });
    rerender({
      facets: { ...DEFAULT_FACET_FILTERS, freeleechOnly: true, year: 2024 },
    });

    expect(fuzzySpy).toHaveBeenCalledTimes(1);
    expect(searchUtils.getFuseBuildCount()).toBe(1);

    fuzzySpy.mockRestore();
  });

  it("keeps Fuse build count at 1 across streaming updates when text filter and quality facet are both active", () => {
    searchUtils.resetFuseCache();
    const emptyIndexers: string[] = [];
    const facets: StructuredFacetFilters = {
      ...DEFAULT_FACET_FILTERS,
      qualities: ["1080p"],
    };

    const batch1 = [sampleResults[0]!, sampleResults[1]!];
    const batch2 = [...batch1, sampleResults[2]!];
    const batch3 = [
      ...batch2,
      {
        Title: "Arch Linux 2024 1080p x264",
        Link: "magnet:?xt=4",
        InfoHash: "4",
        Seeders: 75,
        Leechers: 3,
        Size: 3_000_000_000,
        IndexerId: "1337x",
        Year: 2024,
        Details: "https://example.com/4",
      },
    ];

    const { result, rerender } = renderHook(
      ({ results }: { results: JackettSearchResult[] }) =>
        useFilteredResults({
          results,
          filter: "1080p",
          searchQuery: "linux",
          selectedIndexerFilters: emptyIndexers,
          facets,
          sortField: "Relevance",
          sortDirection: "desc",
        }),
      { initialProps: { results: batch1 } }
    );

    expect(searchUtils.getFuseBuildCount()).toBe(1);
    expect(result.current.totalResults).toBe(1);

    rerender({ results: batch2 });
    expect(searchUtils.getFuseBuildCount()).toBe(1);

    rerender({ results: batch3 });
    expect(searchUtils.getFuseBuildCount()).toBe(1);
    expect(result.current.totalResults).toBe(2);
  });

  it("preserves finite numeric Relevance score when freeleechOnly promotes a different mirror", () => {
    const grouped: JackettSearchResult = {
      Title: "Dune.Part.Two.2024.2160p.REMUX.HEVC",
      Link: "https://tracker-fast.example/1.torrent",
      InfoHash: "shared-rel-hash",
      Seeders: 300,
      Leechers: 15,
      Size: 50_000_000_000,
      IndexerId: "tracker-fast",
      Year: 2024,
      Details: "",
      DownloadVolumeFactor: 1,
      mirrors: [
        {
          Title: "Dune.Part.Two.2024.2160p.REMUX.HEVC",
          Link: "https://tracker-fast.example/1.torrent",
          InfoHash: "shared-rel-hash",
          Seeders: 300,
          Leechers: 15,
          Size: 50_000_000_000,
          IndexerId: "tracker-fast",
          Year: 2024,
          Details: "",
          DownloadVolumeFactor: 1,
        },
        {
          Title: "Dune.Part.Two.2024.2160p.REMUX.HEVC",
          Link: "https://tracker-fl.example/1.torrent",
          InfoHash: "shared-rel-hash",
          Seeders: 40,
          Leechers: 3,
          Size: 50_000_000_000,
          IndexerId: "tracker-fl",
          Year: 2024,
          Details: "",
          DownloadVolumeFactor: 0,
        },
      ],
    };

    const { result } = renderHook(() =>
      useFilteredResults({
        results: [grouped],
        filter: "Dune",
        searchQuery: "dune",
        selectedIndexerFilters: ["tracker-fast", "tracker-fl"],
        facets: {
          ...DEFAULT_FACET_FILTERS,
          freeleechOnly: true,
        },
        sortField: "Relevance",
        sortDirection: "desc",
      })
    );

    expect(result.current.totalResults).toBe(1);
    const top = result.current.sortedResults[0]!;
    expect(top.IndexerId).toBe("tracker-fl");
    expect(top.DownloadVolumeFactor).toBe(0);
    expect(typeof top.Relevance).toBe("number");
    expect(Number.isFinite(top.Relevance)).toBe(true);
    expect(top.Relevance!).toBeGreaterThan(0);
  });

  it("promotes matching secondary mirrors for hideDead, minSeeders, and trackerType, and detects hasTrackerTypes across all mirrors", () => {
    const grouped: JackettSearchResult = {
      Title: "Blade.Runner.2049.2017.2160p.BluRay.HEVC",
      Link: "https://tracker-a.example/1.torrent",
      InfoHash: "bladehash",
      Seeders: 10,
      Leechers: 1,
      Size: 30_000_000_000,
      IndexerId: "tracker-a",
      Year: 2017,
      Details: "",
      DownloadVolumeFactor: 0,
      TrackerType: null,
      mirrors: [
        {
          Title: "Blade.Runner.2049.2017.2160p.BluRay.HEVC",
          Link: "https://tracker-a.example/1.torrent",
          InfoHash: "bladehash",
          Seeders: 10,
          Leechers: 1,
          Size: 30_000_000_000,
          IndexerId: "tracker-a",
          Year: 2017,
          Details: "",
          DownloadVolumeFactor: 0,
        },
        {
          Title: "Blade.Runner.2049.2017.2160p.BluRay.HEVC",
          Link: "https://tracker-b.example/1.torrent",
          InfoHash: "bladehash",
          Seeders: 120,
          Leechers: 5,
          Size: 30_000_000_000,
          IndexerId: "tracker-b",
          Year: 2017,
          Details: "",
          DownloadVolumeFactor: 1,
          TrackerType: "public",
        },
      ],
    };

    const { result: minS } = renderHook(() =>
      useFilteredResults({
        results: [grouped],
        filter: "",
        searchQuery: "blade runner",
        selectedIndexerFilters: [],
        facets: { ...DEFAULT_FACET_FILTERS, minSeeders: 50 },
        sortField: "Seeders",
        sortDirection: "desc",
      })
    );
    expect(minS.current.hasTrackerTypes).toBe(true);
    expect(minS.current.totalResults).toBe(1);
    expect(minS.current.sortedResults[0]?.IndexerId).toBe("tracker-b");

    const { result: pub } = renderHook(() =>
      useFilteredResults({
        results: [grouped],
        filter: "",
        searchQuery: "blade runner",
        selectedIndexerFilters: [],
        facets: { ...DEFAULT_FACET_FILTERS, trackerType: "public" },
        sortField: "Seeders",
        sortDirection: "desc",
      })
    );
    expect(pub.current.totalResults).toBe(1);
    expect(pub.current.sortedResults[0]?.IndexerId).toBe("tracker-b");

    // Conjunctive conflict: tracker-a is freeleech (10 seeders, no trackerType),
    // tracker-b is public (120 seeders, non-freeleech) -> neither mirror matches both
    const { result: conflict } = renderHook(() =>
      useFilteredResults({
        results: [grouped],
        filter: "",
        searchQuery: "blade runner",
        selectedIndexerFilters: [],
        facets: {
          ...DEFAULT_FACET_FILTERS,
          freeleechOnly: true,
          trackerType: "public",
        },
        sortField: "Seeders",
        sortDirection: "desc",
      })
    );
    expect(conflict.current.totalResults).toBe(0);
    expect(conflict.current.facetCounts.freeleech).toBe(0);
    expect(conflict.current.facetCounts.trackerType.public).toBe(0);
  });

  it("matches brute-force facet counts across multi-mirror filter combinations", () => {
    const corpus: JackettSearchResult[] = [
      {
        Title: "Movie.Alpha.2024.2160p.BluRay.HEVC",
        Link: "https://a/1",
        InfoHash: "m1",
        Seeders: 0,
        Leechers: 0,
        Size: 15_000_000_000,
        IndexerId: "priv-fl",
        Year: 2024,
        Details: "",
        DownloadVolumeFactor: 0,
        TrackerType: "private",
        mirrors: [
          {
            Title: "Movie.Alpha.2024.2160p.BluRay.HEVC",
            Link: "https://a/1",
            InfoHash: "m1",
            Seeders: 0,
            Leechers: 0,
            Size: 15_000_000_000,
            IndexerId: "priv-fl",
            Year: 2024,
            Details: "",
            DownloadVolumeFactor: 0,
            TrackerType: "private",
          },
          {
            Title: "Movie.Alpha.2024.2160p.BluRay.HEVC",
            Link: "https://b/1",
            InfoHash: "m1",
            Seeders: 80,
            Leechers: 4,
            Size: 15_000_000_000,
            IndexerId: "pub-alive",
            Year: 2024,
            Details: "",
            DownloadVolumeFactor: 1,
            TrackerType: "public",
          },
        ],
      },
      {
        Title: "Movie.Beta.2024.1080p.WEB-DL.x264",
        Link: "https://a/2",
        InfoHash: "m2",
        Seeders: 25,
        Leechers: 2,
        Size: 5_000_000_000,
        IndexerId: "priv-fl",
        Year: 2024,
        Details: "",
        DownloadVolumeFactor: 0,
        TrackerType: "semi-private",
        mirrors: [
          {
            Title: "Movie.Beta.2024.1080p.WEB-DL.x264",
            Link: "https://a/2",
            InfoHash: "m2",
            Seeders: 25,
            Leechers: 2,
            Size: 5_000_000_000,
            IndexerId: "priv-fl",
            Year: 2024,
            Details: "",
            DownloadVolumeFactor: 0,
            TrackerType: "semi-private",
          },
        ],
      },
    ];

    const scenarios: Array<{
      facets: StructuredFacetFilters;
      indexers: string[];
    }> = [
      { facets: DEFAULT_FACET_FILTERS, indexers: [] },
      { facets: { ...DEFAULT_FACET_FILTERS, hideDead: true }, indexers: [] },
      {
        facets: { ...DEFAULT_FACET_FILTERS, minSeeders: 50 },
        indexers: [],
      },
      {
        facets: { ...DEFAULT_FACET_FILTERS, freeleechOnly: true },
        indexers: [],
      },
      {
        facets: {
          ...DEFAULT_FACET_FILTERS,
          trackerType: "private",
          hideDead: true,
        },
        indexers: [],
      },
      {
        facets: { ...DEFAULT_FACET_FILTERS, qualities: ["2160p"] },
        indexers: ["pub-alive"],
      },
    ];

    const countMatching = (
      f: StructuredFacetFilters,
      idx: string[]
    ): number => {
      const { result } = renderHook(() =>
        useFilteredResults({
          results: corpus,
          filter: "",
          searchQuery: "movie",
          selectedIndexerFilters: idx,
          facets: f,
          sortField: "Seeders",
          sortDirection: "desc",
        })
      );
      return result.current.totalResults;
    };

    for (const { facets, indexers } of scenarios) {
      const { result } = renderHook(() =>
        useFilteredResults({
          results: corpus,
          filter: "",
          searchQuery: "movie",
          selectedIndexerFilters: indexers,
          facets,
          sortField: "Seeders",
          sortDirection: "desc",
        })
      );
      const fc = result.current.facetCounts;
      expect(fc.hideDead).toBe(
        countMatching({ ...facets, hideDead: true }, indexers)
      );
      expect(fc.freeleech).toBe(
        countMatching({ ...facets, freeleechOnly: true }, indexers)
      );
      expect(fc.trackerType.public).toBe(
        countMatching({ ...facets, trackerType: "public" }, indexers)
      );
      expect(fc.trackerType.private).toBe(
        countMatching({ ...facets, trackerType: "private" }, indexers)
      );
      for (const preset of MIN_SEEDER_FACET_OPTIONS) {
        expect(fc.minSeeders[preset]).toBe(
          countMatching({ ...facets, minSeeders: preset }, indexers)
        );
      }
      for (const q of QUALITY_FACET_OPTIONS) {
        expect(fc.qualities[q]).toBe(
          countMatching({ ...facets, qualities: [q] }, indexers)
        );
      }
    }
  });
});
