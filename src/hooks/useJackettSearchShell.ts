import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { SearchFormHandle } from "@/components/SearchForm";
import { preloadResultsChunks } from "@/components/jackettLazyChunks";
import type { SearchPipelineHandle } from "@/components/lazy/SearchPipelineController";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import { useIncognitoMode } from "@/hooks/useIncognitoMode";
import { useIndexerProfiles } from "@/hooks/useIndexerProfiles";
import { useIndexerReconciliation } from "@/hooks/useIndexerReconciliation";
import { useIndexers } from "@/hooks/useIndexers";
import { useLocalStorage } from "@/hooks/usePersistentState";
import {
  type RecentSearchEntry,
  useRecentSearches,
} from "@/hooks/useRecentSearches";
import {
  type SavedSearchRecipe,
  useSavedSearches,
} from "@/hooks/useSavedSearches";
import type { SearchSyncStateSnapshot } from "@/hooks/useSearchUrlSync";
import {
  DEFAULT_SORT_DIR,
  DEFAULT_SORT_FIELD,
  type SortDirection,
  type SortField,
  type UrlSearchState,
  parseUrlSearchState,
} from "@/hooks/useUrlSearchState";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import {
  DEFAULT_INDEXER_SELECTION,
  sanitizeIndexerSelection,
} from "@/lib/indexerSelectionSanitizer";
import type { IndexerStatusSummary } from "@/lib/indexerStatusSummary";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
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
  formatRecentEntryLabel,
  recentEntryToUrlSearchState,
} from "@/lib/structuredSearchDisplay";
import type { IndexerSelectionState } from "@/types/indexer";
import type {
  JackettSearchResult,
  QualityPresetId,
  SearchMode,
  StructuredFacetFilters,
  StructuredSearchParams,
} from "@/types/search";

export function useJackettSearchShell() {
  const initialUrlState = useMemo<UrlSearchState>(
    () =>
      typeof window !== "undefined"
        ? parseUrlSearchState(window.location.search)
        : parseUrlSearchState(""),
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
  const indexerProfilesState = useIndexerProfiles();
  const savedSearchesState = useSavedSearches();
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

  const enqueueOrRun = useCallback((action: PendingSearchAction) => {
    const h = pipelineActionsRef.current;
    if (h) {
      dispatchPipelineAction(h, action);
      return;
    }
    preloadResultsChunks();
    setSearchPipelineMounted(true);
    if (action.type !== "clear") setLoading(true);
    pendingActionsRef.current.push(action);
  }, []);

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

  const handleRetryFailedIndexers = useCallback((failedIds: string[]) => {
    pipelineActionsRef.current?.handleRetryFailedIndexers(failedIds);
  }, []);

  const handleSelectQualityPreset = useCallback((preset: QualityPresetId) => {
    if (pipelineActionsRef.current) {
      pipelineActionsRef.current.handleQualityPresetChange(preset);
    } else {
      setQualityPresetState(preset);
    }
  }, []);

  const handleSaveRecentSearch = useCallback(
    (entry: RecentSearchEntry) => {
      const saved = savedSearchesState.saveSearch(
        formatRecentEntryLabel(entry),
        recentEntryToUrlSearchState(entry)
      );
      if (saved) notifyInfo(`Saved search "${saved.name}"`);
    },
    [notifyInfo, savedSearchesState]
  );

  const buildCurrentUrlState = useCallback(
    (): UrlSearchState =>
      pipelineActionsRef.current
        ? pipelineActionsRef.current.buildUrlState()
        : buildUrlStateFromSnapshot(stateRef.current),
    []
  );

  const handleCopyFallback = useCallback(
    (type: "magnet" | "source" | "infohash", content: string) => {
      if (pipelineActionsRef.current)
        pipelineActionsRef.current.handleCopy(type, content);
      else
        void import("@/lib/shellFallbackActions").then((m) =>
          m.copySingleFallback(type, content)
        );
    },
    []
  );

  const handleBulkCopyFallback = useCallback((items: JackettSearchResult[]) => {
    if (pipelineActionsRef.current)
      pipelineActionsRef.current.handleBulkCopyMagnets(items);
    else
      void import("@/lib/shellFallbackActions").then((m) =>
        m.bulkCopyMagnetsFallback(items)
      );
  }, []);

  const handleExportTxtFallback = useCallback(
    (items: JackettSearchResult[], filename = "jackett-magnets.txt") => {
      if (pipelineActionsRef.current)
        pipelineActionsRef.current.handleExportMagnetsTxt(items, filename);
      else
        void import("@/lib/shellFallbackActions").then((m) =>
          m.exportMagnetsTxtFallback(items, filename)
        );
    },
    []
  );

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
