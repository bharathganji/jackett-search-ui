import { describe, expect, it } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import type {
  JackettSearchResult,
  StructuredFacetFilters,
} from "@/types/search";

import {
  RELEASE_FACET_DIMENSIONS,
  countActiveFacetFilters,
  hasActiveFacetFilters,
  matchesHardReleaseConstraints,
  matchesStructuredFacets,
  prepareFacetFilters,
} from "./facetMatching";

const makeResult = (
  overrides: Partial<JackettSearchResult> = {}
): JackettSearchResult => ({
  Title: "Show.S02E05.2024.1080p.WEB-DL.DDP5.1.H.265-NTb",
  Link: "magnet:?xt=urn:btih:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  InfoHash: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  Seeders: 40,
  Leechers: 5,
  Size: 4 * 1024 ** 3,
  IndexerId: "1337x",
  Year: null,
  Details: "https://example.com/1",
  PublishDate: "2026-01-10T00:00:00Z",
  TrackerType: "public",
  DownloadVolumeFactor: 0,
  ...overrides,
});

describe("facetMatching", () => {
  const nowMs = Date.parse("2026-01-11T00:00:00Z");

  it("matches release groups case-insensitively via prepareFacetFilters and RELEASE_FACET_DIMENSIONS", () => {
    const result = makeResult();
    const facets: StructuredFacetFilters = {
      ...DEFAULT_FACET_FILTERS,
      releaseGroups: ["ntb"],
    };

    expect(RELEASE_FACET_DIMENSIONS.length).toBeGreaterThanOrEqual(11);
    expect(matchesStructuredFacets(result, facets, nowMs)).toBe(true);
    expect(
      matchesStructuredFacets(
        result,
        { ...DEFAULT_FACET_FILTERS, releaseGroups: ["FLUX"] },
        nowMs
      )
    ).toBe(false);
  });

  it("evaluates hard constraints (year, minGB, maxGB) consistently", () => {
    const result = makeResult({ Size: 4 * 1024 ** 3, Year: 2024 });
    const preparedOk = prepareFacetFilters({
      ...DEFAULT_FACET_FILTERS,
      year: 2024,
      minGB: 2,
      maxGB: 6,
    });
    const preparedTooSmall = prepareFacetFilters({
      ...DEFAULT_FACET_FILTERS,
      minGB: 5,
    });

    expect(matchesStructuredFacets(result, preparedOk.facets, nowMs)).toBe(
      true
    );
    expect(
      matchesStructuredFacets(result, preparedTooSmall.facets, nowMs)
    ).toBe(false);
    expect(
      matchesHardReleaseConstraints(
        {
          seeders: 10,
          bytes: 4 * 1024 ** 3,
          sizePreset: "2to10",
          year: 2024,
          qualities: new Set(["1080p"]),
          codecs: new Set(["HEVC"]),
          source: "WEB-DL",
          hdr: [],
          audio: "DDP",
          languages: [],
          audioFlags: [],
          editions: [],
          releaseGroup: "NTb",
          releaseGroupLower: "ntb",
          musicFormat: null,
          musicMedia: null,
          bookFormat: null,
          genres: [],
          tags: [],
          genresLower: new Set(),
          tagsLower: new Set(),
          seasonNumber: 2,
          episodeNumbers: [1],
          isSeasonPack: false,
          isEpisode: true,
          publishTimestamp: nowMs,
          trackerType: "public",
          hasFreeleech: true,
        },
        preparedOk
      )
    ).toBe(true);
  });

  it("evaluates hideInClient using liveInfoHashes and sentKeys", () => {
    const result = makeResult();
    const facets: StructuredFacetFilters = {
      ...DEFAULT_FACET_FILTERS,
      hideInClient: true,
    };

    expect(
      matchesStructuredFacets(result, facets, nowMs, {
        liveInfoHashes: new Set(["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"]),
      })
    ).toBe(false);
    expect(matchesStructuredFacets(result, facets, nowMs, {})).toBe(true);
    expect(countActiveFacetFilters(facets)).toBe(1);
    expect(hasActiveFacetFilters(facets)).toBe(true);
  });
});
