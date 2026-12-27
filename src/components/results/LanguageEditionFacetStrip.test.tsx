import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { FacetMatchCounts } from "@/hooks/useFilteredResults";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import type { StructuredFacetFilters } from "@/types/search";

import { LanguageEditionFacetStrip } from "./LanguageEditionFacetStrip";

const BASE_COUNTS: FacetMatchCounts = {
  hideDead: 0,
  hideInClient: 0,
  minSeeders: {},
  sizePreset: { lt2: 0, "2to10": 0, gt10: 0 },
  qualities: {},
  codecs: {},
  sources: {},
  hdr: {},
  freeleech: 0,
  seasons: {},
  tvMode: { pack: 0, episode: 0 },
  audio: {},
  languages: { Japanese: 4, English: 2 },
  audioFlags: { DUAL: 3, MULTI: 1 },
  editions: { REPACK: 2, Extended: 5 },
  releaseGroups: {},
  musicFormats: {},
  musicMedia: {},
  bookFormats: {},
  genres: {},
  tags: {},
  publishAge: { "24h": 0, "7d": 0, "30d": 0, "1y": 0 },
  trackerType: { public: 0, private: 0 },
};

describe("LanguageEditionFacetStrip", () => {
  it("renders nothing when no languages, audio flags, or editions are available", () => {
    const { container } = render(
      <LanguageEditionFacetStrip
        facets={DEFAULT_FACET_FILTERS}
        onFacetsChange={vi.fn()}
        facetCounts={BASE_COUNTS}
        availableLanguages={[]}
        availableAudioFlags={[]}
        availableEditions={[]}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("toggles language, audio flag, and edition filters on click and excludes on Alt+click", () => {
    let currentFacets: StructuredFacetFilters = { ...DEFAULT_FACET_FILTERS };
    const onFacetsChange = vi.fn(
      (
        updater:
          | StructuredFacetFilters
          | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
      ) => {
        currentFacets =
          typeof updater === "function" ? updater(currentFacets) : updater;
      }
    );
    const onAltExclude = vi.fn();

    render(
      <LanguageEditionFacetStrip
        facets={currentFacets}
        onFacetsChange={onFacetsChange}
        facetCounts={BASE_COUNTS}
        availableLanguages={["Japanese", "English"]}
        availableAudioFlags={["DUAL", "MULTI"]}
        availableEditions={["REPACK", "Extended"]}
        onAltExclude={onAltExclude}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "DUAL (3)" }));
    expect(currentFacets.audioFlags).toEqual(["DUAL"]);

    fireEvent.click(screen.getByRole("button", { name: "Japanese (4)" }));
    expect(currentFacets.languages).toEqual(["Japanese"]);

    fireEvent.click(screen.getByRole("button", { name: "Extended (5)" }));
    expect(currentFacets.editions).toEqual(["Extended"]);

    fireEvent.click(screen.getByRole("button", { name: "REPACK (2)" }), {
      altKey: true,
    });
    expect(onAltExclude).toHaveBeenCalledWith("REPACK");
  });
});
