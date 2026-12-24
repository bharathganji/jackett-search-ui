import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { SearchFormHandle } from "@/components/SearchForm";
import { preloadResultsChunks } from "@/components/jackettLazyChunks";
import type { SearchPipelineHandle } from "@/components/lazy/SearchPipelineController";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import { useColdStartSavedAndProfiles } from "@/hooks/useColdStartSavedAndProfiles";
import {
  useHydrateUrlSearchState,
  useShellFallbackActions,
} from "@/hooks/useHydrateUrlSearchState";
import { useIncognitoMode } from "@/hooks/useIncognitoMode";
import { useIndexerReconciliation } from "@/hooks/useIndexerReconciliation";
import { useIndexers } from "@/hooks/useIndexers";
import { useLocalStorage } from "@/hooks/usePersistentState";
import {
  type RecentSearchEntry,
  useRecentSearches,
} from "@/hooks/useRecentSearches";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import type { SearchSyncStateSnapshot } from "@/hooks/useSearchUrlSync";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import {
  DEFAULT_INDEXER_SELECTION,
  sanitizeIndexerSelection,
} from "@/lib/indexerSelectionSanitizer";
import type { IndexerStatusSummary } from "@/lib/indexerStatusSummary";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import {
  formatRecentEntryLabel,
  recentEntryToUrlSearchState,
} from "@/lib/recentSearchHelpers";
import {
  type PendingSearchAction,
  buildUrlStateFromSnapshot,
  dispatchPipelineAction,
  shouldFocusSearchOnKeyDown,
  shouldToggleIncognitoOnKeyDown,
} from "@/lib/searchActionHelpers";
import {
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  hasStructuredMediaId,
  normalizeStructuredSearchParams,
} from "@/lib/structuredSearch";
import {
  DEFAULT_SORT_DIR,
  DEFAULT_SORT_FIELD,
  type SortDirection,
  type SortField,
  type UrlSearchState,
  readBootstrapUrlSearchState,
} from "@/lib/urlSearchStateDefaults";
import type { IndexerSelectionState } from "@/types/indexer";
import type {
  JackettSearchResult,
  QualityPresetId,
  SearchMode,
  StructuredFacetFilters,
  StructuredSearchParams,
} from "@/types/search";

export function useJackettSearchShell() {
  const { state: initialUrlState, hasQueryParams } = useMemo(
    () =>
      readBootstrapUrlSearchState(
        typeof window !== "undefined" ? window.location.search : ""
      ),
    []
  );
  const hasInitialUrlSearch = useMemo(
    () =>
      Boolean(
        initialUrlState.mode === "browse" ||
        initialUrlState.q.trim() ||
        hasStructuredMediaId(initialUrlState.structured)
      ),
    [initialUrlState]
  );

  const [results, setResults] = useState<JackettSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(hasInitialUrlSearch);
  const [searchPipelineMounted, setSearchPipelineMounted] =
    useState(hasInitialUrlSearch);
  const [statusBarState, setStatusBarState] = useState<{
    summary: IndexerStatusSummary | null;
    browseLabel: string | undefined;
  }>({ summary: null, browseLabel: undefined });

  const searchFormRef = useRef<SearchFormHandle | null>(null);
  const initialMountRanRef = useRef(false);
  const pipelineActionsRef = useRef<SearchPipelineHandle | null>(null);
  const pendingActionsRef = useRef<PendingSearchAction[]>([]);

  const { addToRecentSearches: rawAddToRecentSearches } = useRecentSearches();
  const { announcePolite } = useAnnouncer();
  const {
    savedAndProfilesMounted,
    mountSavedAndProfiles,
    publishSavedAndProfiles,
    indexerProfilesState,
    savedSearchesState,
  } = useColdStartSavedAndProfiles(hasInitialUrlSearch);
  const indexersState = useIndexers();
  const { refetch: refetchIndexersRaw } = indexersState;

  const refetchIndexers = useCallback(
    (refresh?: boolean) => {
      pipelineActionsRef.current?.clearCache();
      return refetchIndexersRaw(refresh);
    },
    [refetchIndexersRaw]
  );

  const [persistedIndexerSelection, setPersistedIndexerSelection] =
    useLocalStorage<IndexerSelectionState>(
      "jackett-indexer-selection",
      DEFAULT_INDEXER_SELECTION,
      { sanitize: sanitizeIndexerSelection }
    );
  const [urlIndexerOverride, setUrlIndexerOverride] =
    useState<IndexerSelectionState | null>(() =>
      initialUrlState.indexers.length > 0
        ? {
            selectedIndexers: initialUrlState.indexers,
            searchMode: "selected",
          }
        : null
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

  useIndexerReconciliation({
    indexers: indexersState.indexers,
    selectedIndexerFilters,
    setSelectedIndexerFilters,
    urlIndexerOverride,
    setUrlIndexerOverride,
    persistedIndexerSelection,
    setPersistedIndexerSelection,
    setInfo,
    announcePolite,
  });

  useHydrateUrlSearchState({
    hasQueryParams,
    setUrlIndexerOverride,
    setSelectedCategories,
    setSelectedIndexerFilters,
    setFilterInputState,
    setSortFieldState,
    setSortDirectionState,
    setQualityPresetState,
    setFacetFiltersState,
    setStructuredParamsState,
  });

  useEffect(() => {
    if (loading || hasInitialUrlSearch) preloadResultsChunks();
  }, [hasInitialUrlSearch, loading]);

  useEffect(() => {
    if (!initialUrlState.q.trim() && initialUrlState.mode !== "browse") {
      searchFormRef.current?.focus({ programmatic: true });
    }
  }, [initialUrlState.mode, initialUrlState.q]);

  const resetForIncognitoExit = useCallback(() => {
    pendingActionsRef.current = [];
    if (pipelineActionsRef.current) {
      pipelineActionsRef.current.clearAllSearch({
        silent: true,
        urlMode: "replace",
        focusSearch: false,
      });
      return;
    }
    setActiveSearchQuery("");
    setSearchMode("search");
    searchFormRef.current?.setQuery("");
    setHasSearched(false);
    setLoading(false);
    setResults([]);
    setError(null);
    setInfo(null);
    setUrlIndexerOverride(null);
    setSelectedCategories([]);
    setSelectedIndexerFilters([]);
    setFilterInputState("");
    setSortFieldState(DEFAULT_SORT_FIELD);
    setSortDirectionState(DEFAULT_SORT_DIR);
    setQualityPresetState(DEFAULT_QUALITY_PRESET);
    setStructuredParamsState(DEFAULT_STRUCTURED_SEARCH_PARAMS);
    setFacetFiltersState(DEFAULT_FACET_FILTERS);
    setStatusBarState({ summary: null, browseLabel: undefined });
  }, []);

  const incognito = useIncognitoMode({
    addToRecentSearches: rawAddToRecentSearches,
    onClearCache: useCallback(
      () => pipelineActionsRef.current?.clearCache(),
      []
    ),
    onResetSearchState: resetForIncognitoExit,
    announcePolite,
    onFallbackFocus: useCallback(() => searchFormRef.current?.focus(), []),
  });
  const {
    isIncognito,
    incognitoButtonRef,
    addToRecentSearches,
    toggleIncognito,
    exitIncognito,
  } = incognito;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (shouldFocusSearchOnKeyDown(e)) {
        e.preventDefault();
        searchFormRef.current?.focus();
      } else if (shouldToggleIncognitoOnKeyDown(e)) {
        e.preventDefault();
        toggleIncognito();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [toggleIncognito]);

  const notifyInfo = useCallback(
    (msg: string) => {
      setInfo(msg);
      announcePolite(msg);
    },
    [announcePolite]
  );

  const enqueueOrRun = useCallback(
    (action: PendingSearchAction) => {
      const h = pipelineActionsRef.current;
      if (h) {
        dispatchPipelineAction(h, action);
        return;
      }
      preloadResultsChunks();
      setSearchPipelineMounted(true);
      mountSavedAndProfiles();
      if (action.type !== "clear") setLoading(true);
      pendingActionsRef.current.push(action);
    },
    [mountSavedAndProfiles]
  );

  const handlePipelineReady = useCallback(() => {
    const queued = pendingActionsRef.current.splice(0);
    for (const action of queued) enqueueOrRun(action);
  }, [enqueueOrRun]);

  const handleStatusSummaryChange = useCallback(
    (summary: IndexerStatusSummary | null, browseLabel: string | undefined) => {
      setStatusBarState((prev) =>
        prev.summary === summary && prev.browseLabel === browseLabel
          ? prev
          : { summary, browseLabel }
      );
    },
    []
  );

  const handleSubmitQuery = useCallback(
    (query?: string) => enqueueOrRun({ type: "submit", query }),
    [enqueueOrRun]
  );
  const handleClearAllSearch = useCallback(
    () => enqueueOrRun({ type: "clear" }),
    [enqueueOrRun]
  );
  const handleSuggestionClick = useCallback(
    (suggestion: string) => enqueueOrRun({ type: "suggestion", suggestion }),
    [enqueueOrRun]
  );
  const handleBrowseWithPreload = useCallback(
    (categoryId?: number) => enqueueOrRun({ type: "browse", categoryId }),
    [enqueueOrRun]
  );
  const handleApplySavedSearch = useCallback(
    (recipe: SavedSearchRecipe) =>
      enqueueOrRun({ type: "applySaved", state: recipe.state, recipe }),
    [enqueueOrRun]
  );
  const handleApplySavedSearchState = useCallback(
    (state: UrlSearchState, recipe?: SavedSearchRecipe) =>
      enqueueOrRun({ type: "applySaved", state, recipe }),
    [enqueueOrRun]
  );
  const handleReplayRecentSearch = useCallback(
    (entry: RecentSearchEntry) => enqueueOrRun({ type: "replayRecent", entry }),
    [enqueueOrRun]
  );
  const handleCancelSearch = useCallback(() => {
    if (pipelineActionsRef.current) {
      pipelineActionsRef.current.cancelSearch();
      return;
    }
    const hadPending = pendingActionsRef.current.length > 0;
    pendingActionsRef.current = [];
    setLoading(false);
    if (hadPending) {
      notifyInfo("Search cancelled by user");
    }
  }, [notifyInfo]);
  const handleCategoriesChange = useCallback((categories: number[]) => {
    if (pipelineActionsRef.current)
      pipelineActionsRef.current.handleCategoriesChange(categories);
    else setSelectedCategories(categories);
  }, []);

  const handleRetryFailedIndexers = useCallback(
    (failedIds: string[]) =>
      pipelineActionsRef.current?.handleRetryFailedIndexers(failedIds),
    []
  );
  const handleSelectQualityPreset = useCallback(
    (preset: QualityPresetId) =>
      pipelineActionsRef.current
        ? pipelineActionsRef.current.handleQualityPresetChange(preset)
        : setQualityPresetState(preset),
    []
  );

  const { saveSearch: saveSavedSearch } = savedSearchesState;
  const handleSaveRecentSearch = useCallback(
    (entry: RecentSearchEntry) => {
      const saved = saveSavedSearch(
        formatRecentEntryLabel(entry),
        recentEntryToUrlSearchState(entry)
      );
      if (saved) notifyInfo(`Saved search "${saved.name}"`);
    },
    [notifyInfo, saveSavedSearch]
  );

  const buildCurrentUrlState = useCallback(
    (): UrlSearchState =>
      pipelineActionsRef.current
        ? pipelineActionsRef.current.buildUrlState()
        : buildUrlStateFromSnapshot(stateRef.current),
    []
  );

  const {
    handleCopyFallback,
    handleBulkCopyFallback,
    handleExportTxtFallback,
  } = useShellFallbackActions(pipelineActionsRef);

  return {
    ...stateSnapshot,
    initialUrlState,
    hasInitialUrlSearch,
    results,
    setResults,
    loading,
    setLoading,
    error,
    setError,
    info,
    setInfo,
    hasSearched,
    setHasSearched,
    searchPipelineMounted,
    savedAndProfilesMounted,
    mountSavedAndProfiles,
    publishSavedAndProfiles,
    statusBarState,
    isIncognito,
    incognitoButtonRef,
    toggleIncognito,
    exitIncognito,
    searchFormRef,
    initialMountRanRef,
    pipelineActionsRef,
    addToRecentSearches,
    indexerProfilesState,
    savedSearchesState,
    indexersState,
    refetchIndexers,
    persistedIndexerSelection,
    setPersistedIndexerSelection,
    setUrlIndexerOverride,
    setIndexerSelection,
    setSelectedCategories,
    setSelectedIndexerFilters,
    setFilterInputState,
    setSortFieldState,
    setSortDirectionState,
    setQualityPresetState,
    setStructuredParamsState,
    setFacetFiltersState,
    setActiveSearchQuery,
    setSearchMode,
    stateRef,
    notifyInfo,
    handlePipelineReady,
    handleStatusSummaryChange,
    handleSubmitQuery,
    handleClearAllSearch,
    handleSuggestionClick,
    handleBrowseWithPreload,
    handleApplySavedSearch,
    handleApplySavedSearchState,
    handleReplayRecentSearch,
    handleCancelSearch,
    handleCategoriesChange,
    handleRetryFailedIndexers,
    handleSelectQualityPreset,
    handleSaveRecentSearch,
    buildCurrentUrlState,
    handleCopyFallback,
    handleBulkCopyFallback,
    handleExportTxtFallback,
  };
}
