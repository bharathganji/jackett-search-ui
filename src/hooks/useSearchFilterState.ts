import { useCallback, useRef, useState } from "react";

import { useHydrateUrlSearchState } from "@/hooks/useHydrateUrlSearchState";
import { useLocalStorage } from "@/hooks/usePersistentState";
import type { SearchSyncStateSnapshot } from "@/hooks/useSearchUrlSync";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import {
  DEFAULT_INDEXER_SELECTION,
  sanitizeIndexerSelection,
} from "@/lib/indexerSelectionSanitizer";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import {
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  normalizeStructuredSearchParams,
} from "@/lib/structuredSearch";
import {
  DEFAULT_SORT_DIR,
  DEFAULT_SORT_FIELD,
  type SortDirection,
  type SortField,
  type UrlSearchState,
} from "@/lib/urlSearchStateDefaults";
import type { IndexerSelectionState } from "@/types/indexer";
import type {
  QualityPresetId,
  SearchMode,
  StructuredFacetFilters,
  StructuredSearchParams,
} from "@/types/search";

function buildInitialIndexerOverride(
  indexers: string[]
): IndexerSelectionState | null {
  return indexers.length > 0
    ? { selectedIndexers: indexers, searchMode: "selected" }
    : null;
}

export function useSearchFilterState(
  initialUrlState: UrlSearchState,
  hasQueryParams: boolean
) {
  const [persistedIndexerSelection, setPersistedIndexerSelection] =
    useLocalStorage<IndexerSelectionState>(
      "jackett-indexer-selection",
      DEFAULT_INDEXER_SELECTION,
      { sanitize: sanitizeIndexerSelection }
    );
  const [urlIndexerOverride, setUrlIndexerOverride] =
    useState<IndexerSelectionState | null>(() =>
      buildInitialIndexerOverride(initialUrlState.indexers)
    );

  const indexerSelection = urlIndexerOverride ?? persistedIndexerSelection;
  const setIndexerSelection = useCallback(
    (next: IndexerSelectionState) => {
      setUrlIndexerOverride(null);
      setPersistedIndexerSelection(next);
    },
    [setPersistedIndexerSelection]
  );

  const [selectedCategories, setSelectedCategories] = useState(
    initialUrlState.categories
  );
  const [selectedIndexerFilters, setSelectedIndexerFilters] = useState(
    initialUrlState.fi
  );
  const [filterInput, setFilterInputState] = useState(initialUrlState.f);
  const [sortField, setSortFieldState] = useState<SortField>(
    initialUrlState.sort
  );
  const [sortDirection, setSortDirectionState] = useState<SortDirection>(
    initialUrlState.dir
  );
  const [qualityPreset, setQualityPresetState] = useState<QualityPresetId>(
    initialUrlState.qualityPreset ?? DEFAULT_QUALITY_PRESET
  );
  const [structuredParams, setStructuredParamsState] =
    useState<StructuredSearchParams>(() =>
      normalizeStructuredSearchParams(initialUrlState.structured)
    );
  const [facetFilters, setFacetFiltersState] = useState<StructuredFacetFilters>(
    initialUrlState.facets
  );
  const [activeSearchQuery, setActiveSearchQuery] = useState(initialUrlState.q);
  const [searchMode, setSearchMode] = useState<SearchMode>(
    initialUrlState.mode === "browse" ? "browse" : "search"
  );

  const stateSnapshot: SearchSyncStateSnapshot = {
    activeSearchQuery,
    searchMode,
    indexerSelection,
    selectedCategories,
    selectedIndexerFilters,
    filterInput,
    sortField,
    sortDirection,
    qualityPreset,
    structuredParams,
    facetFilters,
  };
  const stateRef = useRef<SearchSyncStateSnapshot>(stateSnapshot);
  stateRef.current = stateSnapshot;

  useHydrateUrlSearchState({
    hasQueryParams,
    setSelectedIndexerFilters,
    setFilterInputState,
    setSortFieldState,
    setSortDirectionState,
    setQualityPresetState,
    setFacetFiltersState,
    setStructuredParamsState,
  });

  const resetFilterState = useCallback(() => {
    setActiveSearchQuery("");
    setSearchMode("search");
    setUrlIndexerOverride(null);
    setSelectedCategories([]);
    setSelectedIndexerFilters([]);
    setFilterInputState("");
    setSortFieldState(DEFAULT_SORT_FIELD);
    setSortDirectionState(DEFAULT_SORT_DIR);
    setQualityPresetState(DEFAULT_QUALITY_PRESET);
    setStructuredParamsState(DEFAULT_STRUCTURED_SEARCH_PARAMS);
    setFacetFiltersState(DEFAULT_FACET_FILTERS);
  }, []);

  return {
    stateSnapshot,
    stateRef,
    persistedIndexerSelection,
    setPersistedIndexerSelection,
    urlIndexerOverride,
    setUrlIndexerOverride,
    indexerSelection,
    setIndexerSelection,
    selectedCategories,
    setSelectedCategories,
    selectedIndexerFilters,
    setSelectedIndexerFilters,
    filterInput,
    setFilterInputState,
    sortField,
    setSortFieldState,
    sortDirection,
    setSortDirectionState,
    qualityPreset,
    setQualityPresetState,
    structuredParams,
    setStructuredParamsState,
    facetFilters,
    setFacetFiltersState,
    activeSearchQuery,
    setActiveSearchQuery,
    searchMode,
    setSearchMode,
    resetFilterState,
  };
}
