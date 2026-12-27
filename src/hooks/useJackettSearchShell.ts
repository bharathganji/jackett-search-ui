import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { SearchFormHandle } from "@/components/SearchForm";
import { preloadResultsChunks } from "@/components/jackettLazyChunks";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import { useColdStartSavedAndProfiles } from "@/hooks/useColdStartSavedAndProfiles";
import { useIncognitoMode } from "@/hooks/useIncognitoMode";
import { useIndexerReconciliation } from "@/hooks/useIndexerReconciliation";
import { useIndexers } from "@/hooks/useIndexers";
import {
  type RecentSearchEntry,
  useRecentSearches,
} from "@/hooks/useRecentSearches";
import { useSearchFilterState } from "@/hooks/useSearchFilterState";
import { useSearchPipelineQueue } from "@/hooks/useSearchPipelineQueue";
import type { IndexerStatusSummary } from "@/lib/indexerStatusSummary";
import {
  formatRecentEntryLabel,
  recentEntryToUrlSearchState,
} from "@/lib/recentSearchHelpers";
import {
  shouldFocusSearchOnKeyDown,
  shouldToggleIncognitoOnKeyDown,
} from "@/lib/searchActionHelpers";
import { hasStructuredMediaId } from "@/lib/structuredSearch";
import { readBootstrapUrlSearchState } from "@/lib/urlSearchStateDefaults";
import type { JackettSearchResult } from "@/types/search";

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
  const [statusBarState, setStatusBarState] = useState<{
    summary: IndexerStatusSummary | null;
    browseLabel: string | undefined;
  }>({ summary: null, browseLabel: undefined });

  const searchFormRef = useRef<SearchFormHandle | null>(null);
  const initialMountRanRef = useRef(false);

  const { addToRecentSearches: rawAddToRecentSearches } = useRecentSearches();
  const { announcePolite } = useAnnouncer();
  const {
    savedAndProfilesMounted,
    mountSavedAndProfiles,
    publishSavedAndProfiles,
    indexerProfilesState,
    savedSearchesState,
    watchlistState,
  } = useColdStartSavedAndProfiles(hasInitialUrlSearch);
  const indexersState = useIndexers();
  const { refetch: refetchIndexersRaw } = indexersState;

  const filterState = useSearchFilterState(initialUrlState, hasQueryParams);
  const {
    stateSnapshot,
    stateRef,
    persistedIndexerSelection,
    setPersistedIndexerSelection,
    urlIndexerOverride,
    setUrlIndexerOverride,
    setIndexerSelection,
    selectedIndexerFilters,
    setSelectedIndexerFilters,
    setSelectedCategories,
    setFilterInputState,
    setSortFieldState,
    setSortDirectionState,
    setQualityPresetState,
    setStructuredParamsState,
    setFacetFiltersState,
    setActiveSearchQuery,
    setSearchMode,
    resetFilterState,
  } = filterState;

  const notifyInfo = useCallback(
    (msg: string) => {
      setInfo(msg);
      announcePolite(msg);
    },
    [announcePolite]
  );

  const pipelineQueue = useSearchPipelineQueue({
    hasInitialUrlSearch,
    stateRef,
    mountSavedAndProfiles,
    setLoading,
    setSelectedCategories,
    setQualityPresetState,
    notifyInfo,
  });
  const { pipelineActionsRef, clearPendingActions } = pipelineQueue;

  const refetchIndexers = useCallback(
    (refresh?: boolean) => {
      pipelineActionsRef.current?.clearCache();
      return refetchIndexersRaw(refresh);
    },
    [pipelineActionsRef, refetchIndexersRaw]
  );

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
    clearPendingActions();
    if (pipelineActionsRef.current) {
      pipelineActionsRef.current.clearAllSearch({
        silent: true,
        urlMode: "replace",
        focusSearch: false,
      });
      return;
    }
    searchFormRef.current?.setQuery("");
    setHasSearched(false);
    setLoading(false);
    setResults([]);
    setError(null);
    setInfo(null);
    resetFilterState();
    setStatusBarState({ summary: null, browseLabel: undefined });
  }, [clearPendingActions, pipelineActionsRef, resetFilterState]);

  const incognito = useIncognitoMode({
    addToRecentSearches: rawAddToRecentSearches,
    onClearCache: useCallback(
      () => pipelineActionsRef.current?.clearCache(),
      [pipelineActionsRef]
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
    searchPipelineMounted: pipelineQueue.searchPipelineMounted,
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
    watchlistState,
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
    handlePipelineReady: pipelineQueue.handlePipelineReady,
    handleStatusSummaryChange,
    handleSubmitQuery: pipelineQueue.handleSubmitQuery,
    handleClearAllSearch: pipelineQueue.handleClearAllSearch,
    handleSuggestionClick: pipelineQueue.handleSuggestionClick,
    handleBrowseWithPreload: pipelineQueue.handleBrowseWithPreload,
    handleApplySavedSearch: pipelineQueue.handleApplySavedSearch,
    handleApplySavedSearchState: pipelineQueue.handleApplySavedSearchState,
    handleReplayRecentSearch: pipelineQueue.handleReplayRecentSearch,
    handleCancelSearch: pipelineQueue.handleCancelSearch,
    handleCategoriesChange: pipelineQueue.handleCategoriesChange,
    handleRetryFailedIndexers: pipelineQueue.handleRetryFailedIndexers,
    handleSelectQualityPreset: pipelineQueue.handleSelectQualityPreset,
    handleSaveRecentSearch,
    buildCurrentUrlState: pipelineQueue.buildCurrentUrlState,
    handleCopyFallback: pipelineQueue.handleCopyFallback,
    handleBulkCopyFallback: pipelineQueue.handleBulkCopyFallback,
    handleExportTxtFallback: pipelineQueue.handleExportTxtFallback,
  };
}
