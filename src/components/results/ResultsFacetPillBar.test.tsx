import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { FacetMatchCounts } from "@/hooks/useFilteredResults";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";

import { ResultsFacetPillBar } from "./ResultsFacetPillBar";

const counts: FacetMatchCounts = {
  hideDead: 4,
  hideInClient: 1,
  minSeeders: { 5: 4, 20: 2, 50: 1 },
  sizePreset: { lt2: 2, "2to10": 1, gt10: 0 },
  qualities: { "1080p": 3 },
  codecs: {},
  sources: {},
  hdr: {},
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

describe("ResultsFacetPillBar", () => {
  it("cycles minSeeders, toggles boolean/size facets, and handles year + hidden restore", async () => {
    const user = userEvent.setup();
    const onFacetsChange = vi.fn();
    const onRestoreHidden = vi.fn();

    render(
      <ResultsFacetPillBar
        facets={DEFAULT_FACET_FILTERS}
        onFacetsChange={onFacetsChange}
        activeFacetCount={2}
        facetCounts={counts}
        showVideoFacetGroups={true}
        hasFreeleech={true}
        availableYears={[2025, 2024]}
        hasClientData={true}
        hiddenInResultsCount={3}
        onRestoreHidden={onRestoreHidden}
        onAltExclude={vi.fn()}
      />
    );

    expect(screen.getByText(/2 active/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Hide dead/i }));
    await user.click(screen.getByRole("button", { name: /Min seeds/i }));
    await user.click(screen.getByRole("button", { name: /Hide in client/i }));
    await user.click(screen.getByRole("button", { name: /< 2 GB/i }));
    await user.selectOptions(
      screen.getByRole("combobox", { name: /Filter by year/i }),
      "2025"
    );
    await user.click(screen.getByRole("button", { name: /3 hidden/i }));

    expect(onFacetsChange).toHaveBeenCalledTimes(5);
    expect(onRestoreHidden).toHaveBeenCalledTimes(1);
  });
});
