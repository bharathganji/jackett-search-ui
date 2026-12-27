import { type RefObject, Suspense, lazy, memo, useCallback } from "react";

import type { FacetMatchCounts } from "@/hooks/useFilteredResults";
import { toggleExclusionTerm } from "@/lib/badgeFilterActions";
import { hasTvReleaseControls } from "@/lib/facetMatching";
import type { StructuredFacetFilters } from "@/types/search";

import {
  type ResultsFacetContextualOptions,
  ResultsFacetPillBar,
} from "./ResultsFacetPillBar";
import { ResultsFilterInputBar } from "./ResultsFilterInputBar";

const TvReleaseFacetStrip = lazy(() =>
  import("./TvReleaseFacetStrip").then((m) => ({
    default: m.TvReleaseFacetStrip,
  }))
);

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
  const {
    filterInput,
    onFilterInputChange,
    filterInputRef,
    isFiltering,
    isAnyFilterActive,
    onClearAllFilters,
    exclusions,
  } = filterState;
  const { facets, onFacetsChange, activeFacetCount, facetCounts } =
    facetSelection;
  const {
    showVideoFacetGroups,
    showTvFacets = false,
    availableSeasons = [],
    availableAudio = [],
    availableLanguages = [],
    availableAudioFlags = [],
    availableEditions = [],
    availableReleaseGroups = [],
    contextualFacets,
    hasTrackerTypes = false,
    hasFreeleech,
    availableYears,
    hasClientData = false,
  } = availableOptions;
  const hiddenInResultsCount = visibility?.hiddenInResultsCount ?? 0;
  const onRestoreHidden = visibility?.onRestoreHidden;
  const onBlockReleaseGroup = visibility?.onBlockReleaseGroup;

  const showReleaseStrip = hasTvReleaseControls({
    facets,
    showTvFacets,
    availableSeasons,
    availableAudio,
    availableLanguages,
    availableAudioFlags,
    availableEditions,
    availableReleaseGroups,
    hasTrackerTypes,
  });

  const handleAltExclude = useCallback(
    (term: string) => {
      onFilterInputChange(toggleExclusionTerm(filterInput, term));
    },
    [filterInput, onFilterInputChange]
  );

  return (
    <>
      <ResultsFilterInputBar
        filterInput={filterInput}
        onFilterInputChange={onFilterInputChange}
        filterInputRef={filterInputRef}
        isFiltering={isFiltering}
        isAnyFilterActive={isAnyFilterActive}
        onClearAllFilters={onClearAllFilters}
        exclusions={exclusions}
      />

      <ResultsFacetPillBar
        facets={facets}
        onFacetsChange={onFacetsChange}
        activeFacetCount={activeFacetCount}
        facetCounts={facetCounts}
        showVideoFacetGroups={showVideoFacetGroups}
        contextualFacets={contextualFacets}
        hasFreeleech={hasFreeleech}
        availableYears={availableYears}
        hasClientData={hasClientData}
        hiddenInResultsCount={hiddenInResultsCount}
        onRestoreHidden={onRestoreHidden}
        onAltExclude={handleAltExclude}
      />

      {showReleaseStrip && (
        <Suspense fallback={null}>
          <TvReleaseFacetStrip
            facets={facets}
            onFacetsChange={onFacetsChange}
            facetCounts={facetCounts}
            showTvFacets={showTvFacets}
            availableSeasons={availableSeasons}
            availableAudio={availableAudio}
            availableLanguages={availableLanguages}
            availableAudioFlags={availableAudioFlags}
            availableEditions={availableEditions}
            availableReleaseGroups={availableReleaseGroups}
            hasTrackerTypes={hasTrackerTypes}
            onAltExclude={handleAltExclude}
            onBlockReleaseGroup={onBlockReleaseGroup}
          />
        </Suspense>
      )}
    </>
  );
});
