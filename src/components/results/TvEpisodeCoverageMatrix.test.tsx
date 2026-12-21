import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { resolveQualityProfile } from "@/lib/qualityProfiles";
import { buildTvSeasonCoverage } from "@/lib/tvEpisodeCoverage";
import {
  DEFAULT_FACET_FILTERS,
  type JackettSearchResult,
  type StructuredFacetFilters,
} from "@/types/search";

import { TvEpisodeCoverageMatrix } from "./TvEpisodeCoverageMatrix";

function makeResult(
  Title: string,
  extra?: Partial<JackettSearchResult>
): JackettSearchResult {
  return {
    Title,
    Link: `https://example.com/${encodeURIComponent(Title)}`,
    InfoHash: null,
    Details: `https://example.com/details/${encodeURIComponent(Title)}`,
    IndexerId: "test",
    Year: 2024,
    Size: 1_500_000_000,
    Seeders: 30,
    Leechers: 2,
    CategoryDesc: "TV",
    ...extra,
  };
}

describe("TvEpisodeCoverageMatrix", () => {
  const profile = resolveQualityProfile("balanced");

  it("renders season tabs, episode statuses, toggles episode filter, and stages missing episodes", () => {
    const results = [
      makeResult("Severance.S01E01.1080p.WEB-DL-NTb", { InfoHash: "hash1" }),
      makeResult("Severance.S01E03.2160p.WEB-DL.HEVC-FLUX"),
      makeResult("Severance.S01.Complete.2160p.WEB-DL-FLUX"),
    ];
    const coverage = buildTvSeasonCoverage(
      results,
      profile,
      undefined,
      new Set(["hash1"])
    )!;

    let facets: StructuredFacetFilters = { ...DEFAULT_FACET_FILTERS };
    const onFacetsChange = vi.fn(
      (
        updater:
          | StructuredFacetFilters
          | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
      ) => {
        facets = typeof updater === "function" ? updater(facets) : updater;
      }
    );
    const onStageMissingEpisodes = vi.fn();

    render(
      <TvEpisodeCoverageMatrix
        coverage={coverage}
        facets={facets}
        onFacetsChange={onFacetsChange}
        onStageMissingEpisodes={onStageMissingEpisodes}
      />
    );

    expect(screen.getByText("Season Coverage")).toBeInTheDocument();
    expect(screen.getByText("2/3 available")).toBeInTheDocument();
    expect(screen.getByText("1 in client")).toBeInTheDocument();
    expect(screen.getByText("1 missing")).toBeInTheDocument();
    expect(screen.getByText(/Season Pack Available/)).toBeInTheDocument();

    // Missing episode E02 is disabled
    expect(screen.getByRole("button", { name: /E02 Missing/ })).toBeDisabled();

    // Click available E03 to filter by season 1 episode 3
    fireEvent.click(screen.getByRole("button", { name: /E03 1 release/ }));
    expect(facets.seasons).toEqual([1]);
    expect(facets.episodes).toEqual([3]);

    // Click Queue missing episodes to stage E03 into BulkActionBar (no auto-send)
    fireEvent.click(
      screen.getByRole("button", { name: /Queue missing episodes \(1\)/ })
    );
    expect(onStageMissingEpisodes).toHaveBeenCalledTimes(1);
    expect(onStageMissingEpisodes.mock.calls[0]?.[0]).toHaveLength(1);
    expect(onStageMissingEpisodes.mock.calls[0]?.[0]?.[0]?.Title).toContain(
      "S01E03"
    );
  });
});
