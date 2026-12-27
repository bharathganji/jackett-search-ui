import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { FacetMatchCounts } from "@/hooks/useFilteredResults";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";

import { ResultsFacetToolbar } from "./ResultsFacetToolbar";

const sampleCounts: FacetMatchCounts = {
  hideDead: 5,
  hideInClient: 0,
  minSeeders: { 5: 5, 20: 3, 50: 1 },
  sizePreset: { lt2: 2, "2to10": 3, gt10: 1 },
  qualities: { "1080p": 5, "2160p": 3 },
  codecs: { HEVC: 4 },
  sources: { "WEB-DL": 6 },
  hdr: { DV: 2 },
  audio: {},
  languages: {},
  audioFlags: {},
  editions: {},
  seasons: {},
  tvMode: { pack: 0, episode: 0 },
  releaseGroups: {},
  musicFormats: {},
  musicMedia: {},
  bookFormats: {},
  genres: {},
  tags: {},
  trackerType: { public: 0, private: 0 },
  publishAge: { "24h": 0, "7d": 0, "30d": 0, "1y": 0 },
  freeleech: 2,
};

describe("ResultsFacetToolbar", () => {
  it("handles filter input, exclusion chip removal, facet toggles, and clear-all", async () => {
    const user = userEvent.setup();
    const onFilterInputChange = vi.fn();
    const onFacetsChange = vi.fn();
    const onClearAllFilters = vi.fn();

    render(
      <ResultsFacetToolbar
        filterState={{
          filterInput: "dune -cam",
          onFilterInputChange,
          filterInputRef: { current: null },
          isFiltering: false,
          isAnyFilterActive: true,
          onClearAllFilters,
          exclusions: ["cam"],
        }}
        facetSelection={{
          facets: DEFAULT_FACET_FILTERS,
          onFacetsChange,
          activeFacetCount: 0,
          facetCounts: sampleCounts,
        }}
        availableOptions={{
          showVideoFacetGroups: true,
          hasFreeleech: true,
          availableYears: [2024, 2023],
        }}
      />
    );

    const removeExclusion = screen.getByRole("button", {
      name: /Remove exclusion -cam/i,
    });
    await user.click(removeExclusion);
    expect(onFilterInputChange).toHaveBeenCalledWith("dune");

    await user.click(screen.getByRole("button", { name: /Freeleech/i }));
    expect(onFacetsChange).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /Clear all/i }));
    expect(onClearAllFilters).toHaveBeenCalledTimes(1);
  });
});
