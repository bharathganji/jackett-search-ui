import {
  type RefObject,
  Suspense,
  lazy,
  memo,
  useCallback,
  useEffect,
} from "react";

import type { FacetMatchCounts } from "@/hooks/useFilteredResults";
import { toggleExclusionTerm } from "@/lib/badgeFilterActions";
import { hasTvReleaseControls } from "@/lib/facetMatching";
import type { StructuredFacetFilters } from "@/types/search";

import {
  type ResultsFacetContextualOptions,
  ResultsFacetPillBar,
} from "./ResultsFacetPillBar";
import { ResultsFilterInputBar } from "./ResultsFilterInputBar";

const loadTvReleaseFacetStrip = () =>
  import("./TvReleaseFacetStrip").then((m) => ({
    default: m.TvReleaseFacetStrip,
  }));

const TvReleaseFacetStrip = lazy(loadTvReleaseFacetStrip);

export interface ResultsFacetFilterState {
  filterInput: string;
  onFilterInputChange: (value: string) => void;
  filterInputRef: RefObject<HTMLInputElement | null>;
  isFiltering: boolean;
  isAnyFilterActive: boolean;
  onClearAllFilters: () => void;
  exclusions: string[];
}

export interface ResultsFacetSelection {
  facets: StructuredFacetFilters;
  onFacetsChange: (
    updater:
      | StructuredFacetFilters
      | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
  ) => void;
  activeFacetCount: number;
  facetCounts: FacetMatchCounts;
}

export interface ResultsFacetAvailableOptions {
  showVideoFacetGroups: boolean;
  showTvFacets?: boolean | undefined;
  availableSeasons?: number[] | undefined;
  availableAudio?: string[] | undefined;
  availableLanguages?: string[] | undefined;
  availableAudioFlags?: string[] | undefined;
  availableEditions?: string[] | undefined;
  availableReleaseGroups?: string[] | undefined;
  contextualFacets?: ResultsFacetContextualOptions | undefined;
  hasTrackerTypes?: boolean | undefined;
  hasFreeleech: boolean;
  availableYears: number[];
  hasClientData?: boolean | undefined;
}

export interface ResultsFacetVisibility {
  hiddenInResultsCount?: number | undefined;
  onRestoreHidden?: (() => void) | undefined;
  onBlockReleaseGroup?: ((group: string) => void) | undefined;
}

export interface ResultsFacetToolbarProps {
  filterState: ResultsFacetFilterState;
  facetSelection: ResultsFacetSelection;
  availableOptions: ResultsFacetAvailableOptions;
  visibility?: ResultsFacetVisibility | undefined;
}

export const ResultsFacetToolbar = memo(function ResultsFacetToolbar({
  filterState,
  facetSelection,
  availableOptions,
  visibility,
}: ResultsFacetToolbarProps) {
  const { filterInput, onFilterInputChange } = filterState;
  const { facets, onFacetsChange, facetCounts } = facetSelection;
  const opts = availableOptions;
  const releaseStripProps = {
    facets,
    showTvFacets: opts.showTvFacets ?? false,
    availableAudio: opts.availableAudio ?? [],
    availableLanguages: opts.availableLanguages ?? [],
    availableAudioFlags: opts.availableAudioFlags ?? [],
    availableEditions: opts.availableEditions ?? [],
    availableReleaseGroups: opts.availableReleaseGroups ?? [],
    hasTrackerTypes: opts.hasTrackerTypes ?? false,
  };
  const showReleaseStrip = hasTvReleaseControls(releaseStripProps);

  useEffect(() => {
    if (opts.showTvFacets || showReleaseStrip) {
      void loadTvReleaseFacetStrip();
    }
  }, [opts.showTvFacets, showReleaseStrip]);

  const handleAltExclude = useCallback(
    (term: string) => {
      onFilterInputChange(toggleExclusionTerm(filterInput, term));
    },
    [filterInput, onFilterInputChange]
  );

  return (
    <>
      <ResultsFilterInputBar {...filterState} />

      <ResultsFacetPillBar
        {...facetSelection}
        showVideoFacetGroups={opts.showVideoFacetGroups}
        contextualFacets={opts.contextualFacets}
        hasFreeleech={opts.hasFreeleech}
        availableYears={opts.availableYears}
        hasClientData={opts.hasClientData ?? false}
        hiddenInResultsCount={visibility?.hiddenInResultsCount ?? 0}
        onRestoreHidden={visibility?.onRestoreHidden}
        onAltExclude={handleAltExclude}
      />

      {showReleaseStrip && (
        <Suspense fallback={null}>
          <TvReleaseFacetStrip
            {...releaseStripProps}
            onFacetsChange={onFacetsChange}
            facetCounts={facetCounts}
            availableSeasons={opts.availableSeasons ?? []}
            onAltExclude={handleAltExclude}
            onBlockReleaseGroup={visibility?.onBlockReleaseGroup}
          />
        </Suspense>
      )}
    </>
  );
});
