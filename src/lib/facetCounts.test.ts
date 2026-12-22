import { describe, expect, it } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import type {
  JackettSearchResult,
  StructuredFacetFilters,
} from "@/types/search";

import { computeFacetCounts } from "./facetCounts";
import { matchesStructuredFacets } from "./facetMatching";

const makeResult = (
  title: string,
  overrides: Partial<JackettSearchResult> = {}
): JackettSearchResult => ({
  Title: title,
  Link: `magnet:?xt=urn:btih:${title.length.toString().padStart(40, "a")}`,
  InfoHash: title.length.toString().padStart(40, "a"),
  Seeders: 25,
  Leechers: 3,
  Size: 3 * 1024 ** 3,
  IndexerId: "1337x",
  Year: null,
  Details: "https://example.com/item",
  PublishDate: "2026-01-10T00:00:00Z",
  TrackerType: "public",
  DownloadVolumeFactor: 0,
  ...overrides,
});

describe("facetCounts", () => {
  const nowMs = Date.parse("2026-01-11T00:00:00Z");

  it("canonicalizes mixed-case release groups into a single lowercase key and matches matchesStructuredFacets", () => {
    const results = [
      makeResult("Movie.2024.1080p.WEB-DL.DDP5.1.H.265-NTb"),
      makeResult("Movie.2024.2160p.WEB-DL.DDP5.1.H.265-NTB"),
      makeResult("Movie.2024.1080p.BluRay.x264-FLUX"),
    ];

    const counts = computeFacetCounts(
      results,
      DEFAULT_FACET_FILTERS,
      [],
      nowMs
    );
    expect(counts.releaseGroups["ntb"]).toBe(2);
    expect(counts.releaseGroups["NTb"]).toBeUndefined();
    expect(counts.releaseGroups["NTB"]).toBeUndefined();
    expect(counts.releaseGroups["flux"]).toBe(1);

    // Cross-filtering: when releaseGroups=['NTb'] is active, flux still gets its sole-fail cross-filtered count
    const filteredFacets: StructuredFacetFilters = {
      ...DEFAULT_FACET_FILTERS,
      releaseGroups: ["NTb"],
    };
    const crossCounts = computeFacetCounts(results, filteredFacets, [], nowMs);
    expect(crossCounts.releaseGroups["ntb"]).toBe(2);
    expect(crossCounts.releaseGroups["flux"]).toBe(1);

    const matched = results.filter((r) =>
      matchesStructuredFacets(r, filteredFacets, nowMs)
    );
    expect(matched).toHaveLength(2);
    expect(crossCounts.qualities["1080p"]).toBe(1);
    expect(crossCounts.qualities["2160p"]).toBe(1);
  });
});
