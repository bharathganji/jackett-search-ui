import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { FacetMatchCounts } from "@/lib/facetCounts";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import type { StructuredFacetFilters } from "@/types/search";

import { ContextualFacetChips } from "./ContextualFacetChips";

function makeCounts(
  overrides: Partial<FacetMatchCounts> = {}
): FacetMatchCounts {
  return {
    hideDead: 0,
    hideInClient: 0,
    freeleech: 0,
    minSeeders: {},
    sizePreset: { lt2: 0, "2to10": 0, gt10: 0 },
    qualities: {},
    codecs: {},
    sources: {},
    hdr: {},
    tvMode: { pack: 0, episode: 0 },
    seasons: {},
    audio: {},
    languages: {},
    audioFlags: {},
    editions: {},
    releaseGroups: {},
    musicFormats: { FLAC: 4 },
    musicMedia: { Vinyl: 2 },
    bookFormats: { EPUB: 3 },
    genres: { "sci-fi": 5 },
    tags: { remastered: 2 },
    trackerType: { public: 0, private: 0 },
    publishAge: { "24h": 0, "7d": 0, "30d": 0, "1y": 0 },
    ...overrides,
  };
}

describe("ContextualFacetChips", () => {
  it("renders nothing when no contextual options or active facets exist", () => {
    const { container } = render(
      <ContextualFacetChips
        facets={DEFAULT_FACET_FILTERS}
        facetCounts={makeCounts()}
        onFacetsChange={vi.fn()}
        onAltExclude={vi.fn()}
        availableMusicFormats={[]}
        availableMusicMedia={[]}
        availableBookFormats={[]}
        availableGenres={[]}
        availableTags={[]}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("toggles music, book, genre, and tag chips on click and excludes on Alt+click", () => {
    let current: StructuredFacetFilters = { ...DEFAULT_FACET_FILTERS };
    const onFacetsChange = vi.fn(
      (
        updater:
          | StructuredFacetFilters
          | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
      ) => {
        current = typeof updater === "function" ? updater(current) : updater;
      }
    );
    const onAltExclude = vi.fn();

    render(
      <ContextualFacetChips
        facets={current}
        facetCounts={makeCounts()}
        onFacetsChange={onFacetsChange}
        onAltExclude={onAltExclude}
        availableMusicFormats={["FLAC"]}
        availableMusicMedia={["Vinyl"]}
        availableBookFormats={["EPUB"]}
        availableGenres={["Sci-Fi"]}
        availableTags={["remastered"]}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "FLAC (4)" }));
    expect(current.musicFormats).toEqual(["FLAC"]);

    fireEvent.click(screen.getByRole("button", { name: "Vinyl (2)" }));
    expect(current.musicMedia).toEqual(["Vinyl"]);

    fireEvent.click(screen.getByRole("button", { name: "EPUB (3)" }));
    expect(current.bookFormats).toEqual(["EPUB"]);

    fireEvent.click(screen.getByRole("button", { name: "Sci-Fi (5)" }));
    expect(current.genres).toEqual(["Sci-Fi"]);

    fireEvent.click(screen.getByRole("button", { name: "#remastered (2)" }));
    expect(current.tags).toEqual(["remastered"]);

    fireEvent.click(screen.getByRole("button", { name: "FLAC (4)" }), {
      altKey: true,
    });
    expect(onAltExclude).toHaveBeenCalledWith("FLAC");
  });
});
