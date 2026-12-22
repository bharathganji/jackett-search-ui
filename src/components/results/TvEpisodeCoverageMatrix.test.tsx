import { fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { resolveQualityProfile } from "@/lib/qualityProfiles";
import { buildTvSeasonCoverage } from "@/lib/tvEpisodeCoverage";
import type {
  JackettSearchResult,
  StructuredFacetFilters,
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

  it("renders season tabs, episode statuses, toggles episode filter, and stages missing episodes", async () => {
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

    const { container } = render(
      <TvEpisodeCoverageMatrix
        coverage={coverage}
        facets={facets}
        onFacetsChange={onFacetsChange}
        onStageMissingEpisodes={onStageMissingEpisodes}
      />
    );

    expect(
      screen.getByRole("region", { name: "Season episode coverage matrix" })
    ).toBeInTheDocument();
    expect(screen.getByText("Season Coverage")).toBeInTheDocument();
    expect(screen.getByText("2/3 available")).toBeInTheDocument();
    expect(screen.getByText("1 in client")).toBeInTheDocument();
    expect(screen.getByText("1 missing")).toBeInTheDocument();
    expect(screen.getByText(/Season Pack Available/)).toBeInTheDocument();

    // Missing episode E02 is disabled and derives its accessible name from visible text
    expect(screen.getByRole("button", { name: /E02.*Missing/ })).toBeDisabled();

    // Click available E03 to filter by season 1 episode 3 (native visible label includes resolution)
    fireEvent.click(
      screen.getByRole("button", { name: /E03.*2160p.*1 release/ })
    );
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

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toHaveLength(0);
  });

  it("supports APG keyboard navigation across season tabs and keeps TabsPanel mounted when collapsed", async () => {
    const results = [
      makeResult("Show.S01E01.1080p.WEB-DL"),
      makeResult("Show.S02E01.1080p.WEB-DL"),
      makeResult("Show.S03E01.1080p.WEB-DL"),
    ];
    const coverage = buildTvSeasonCoverage(results, profile)!;

    const { container } = render(
      <TvEpisodeCoverageMatrix
        coverage={coverage}
        facets={{ ...DEFAULT_FACET_FILTERS }}
        onFacetsChange={vi.fn()}
      />
    );

    const tabS01 = screen.getByRole("tab", { name: "S01" });
    const tabS02 = screen.getByRole("tab", { name: "S02" });
    const tabS03 = screen.getByRole("tab", { name: "S03" });

    expect(tabS01).toHaveAttribute("aria-selected", "true");
    expect(tabS01).toHaveAttribute("tabindex", "0");
    expect(tabS02).toHaveAttribute("tabindex", "-1");

    const panel = screen.getByRole("tabpanel");
    expect(panel).toHaveAttribute("aria-labelledby", tabS01.id);
    expect(tabS01).toHaveAttribute("aria-controls", panel.id);

    tabS01.focus();
    fireEvent.keyDown(tabS01, { key: "ArrowRight" });
    expect(tabS02).toHaveAttribute("aria-selected", "true");
    expect(tabS02).toHaveAttribute("tabindex", "0");
    expect(document.activeElement).toBe(tabS02);
    expect(panel).toHaveAttribute("aria-labelledby", tabS02.id);

    fireEvent.keyDown(tabS02, { key: "End" });
    expect(tabS03).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(tabS03);

    fireEvent.keyDown(tabS03, { key: "Home" });
    expect(tabS01).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(tabS01);

    fireEvent.keyDown(tabS01, { key: "ArrowLeft" });
    expect(tabS03).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(tabS03);

    // Collapse the matrix: TabsPanel stays mounted with hidden class so aria-controls never dangles
    fireEvent.click(screen.getByRole("button", { name: /Season Coverage/i }));
    const controlsId = tabS03.getAttribute("aria-controls");
    expect(controlsId).toBeTruthy();
    const collapsedPanel = document.getElementById(controlsId!);
    expect(collapsedPanel).toBeInTheDocument();
    expect(collapsedPanel).toHaveClass("hidden");

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toHaveLength(0);
  });
});
