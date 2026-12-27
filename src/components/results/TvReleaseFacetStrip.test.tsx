import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { FacetMatchCounts } from "@/hooks/useFilteredResults";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";

import { TvReleaseFacetStrip } from "./TvReleaseFacetStrip";

const emptyCounts: FacetMatchCounts = {
  hideDead: 0,
  hideInClient: 0,
  minSeeders: { 5: 0, 20: 0, 50: 0 },
  sizePreset: { lt2: 0, "2to10": 0, gt10: 0 },
  qualities: {},
  codecs: {},
  sources: {},
  hdr: {},
  audio: { Atmos: 3 },
  languages: {},
  audioFlags: {},
  editions: {},
  seasons: { 1: 4, 2: 2 },
  tvMode: { pack: 2, episode: 4 },
  releaseGroups: { NTb: 2, FLUX: 1 },
  musicFormats: {},
  musicMedia: {},
  bookFormats: {},
  genres: {},
  tags: {},
  trackerType: { public: 5, private: 1 },
  publishAge: { "24h": 1, "7d": 3, "30d": 5, "1y": 6 },
  freeleech: 2,
};

describe("TvReleaseFacetStrip", () => {
  it("toggles TV pack mode, season chips, audio chips, and release group select", async () => {
    const user = userEvent.setup();
    const onFacetsChange = vi.fn();

    render(
      <TvReleaseFacetStrip
        facets={DEFAULT_FACET_FILTERS}
        onFacetsChange={onFacetsChange}
        facetCounts={emptyCounts}
        showTvFacets={true}
        availableSeasons={[1, 2]}
        availableAudio={["Atmos"]}
        availableReleaseGroups={["NTb", "FLUX"]}
        hasTrackerTypes={true}
      />
    );

    await user.click(screen.getByRole("button", { name: /Season Packs/i }));
    expect(onFacetsChange).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /S01/i }));
    await user.click(screen.getByRole("button", { name: /Atmos/i }));
    await user.selectOptions(
      screen.getByLabelText(/Filter by tracker type/i),
      "public"
    );

    expect(onFacetsChange).toHaveBeenCalledTimes(4);
  });

  it("displays canonicalized lowercase release group counts for mixed-case group labels", () => {
    const onFacetsChange = vi.fn();
    render(
      <TvReleaseFacetStrip
        facets={DEFAULT_FACET_FILTERS}
        onFacetsChange={onFacetsChange}
        facetCounts={{
          ...emptyCounts,
          releaseGroups: { ntb: 7, flux: 3 },
        }}
        showTvFacets={true}
        availableSeasons={[1]}
        availableAudio={[]}
        availableReleaseGroups={["NTb", "FLUX"]}
        hasTrackerTypes={false}
      />
    );

    expect(screen.getByRole("button", { name: "NTb (7)" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "FLUX (3)" })
    ).toBeInTheDocument();
  });
});
