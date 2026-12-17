import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { SearchFormHandle } from "@/components/SearchForm";
import {
  DEFAULT_FACET_FILTERS,
  type JackettSearchResult,
  type StructuredFacetFilters,
} from "@/types/search";

import type { IndexerSelectionState } from "../types/indexer";
import { useAnnouncer } from "./useAnnouncer";
import { useClipboardExportActions } from "./useClipboardExportActions";
import { useDownloadClients } from "./useDownloadClients";
import { useIndexerProfiles } from "./useIndexerProfiles";
import { useIndexerReconciliation } from "./useIndexerReconciliation";
import { useIndexers } from "./useIndexers";
import { useLocalStorage } from "./usePersistentState";
import { useRecentSearches } from "./useRecentSearches";
import { useResultBatching } from "./useResultBatching";
import { useSavedSearches } from "./useSavedSearches";
import { useSavedTorrents } from "./useSavedTorrents";
import { useSearch } from "./useSearch";
import { useSearchCache } from "./useSearchCache";
import {
  type SearchSyncStateSnapshot,
  useSearchUrlSync,
} from "./useSearchUrlSync";
import {
  DEFAULT_SORT_DIR,
  DEFAULT_SORT_FIELD,
  type SortDirection,
  type SortField,
  type UrlSearchState,
  parseUrlSearchState,
} from "./useUrlSearchState";

export function shouldFocusSearchOnKeyDown(event: KeyboardEvent): boolean {
  if (event.isComposing) {
    return false;
  }

  const target = event.target;
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  ) {
    return false;
  }

  return (
    (event.ctrlKey || event.metaKey) &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === "k"
  );
}

export const useJackettSearch = () => {
  const initialUrlState = useMemo<UrlSearchState>(
    () =>
      typeof window !== "undefined"
        ? parseUrlSearchState(window.location.search)
        : parseUrlSearchState(""),
    []
  );

  const [results, setResults] = useState<JackettSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(
    Boolean(initialUrlState.q.trim())
  );

  const { getCachedResults, setCachedResults, clearCache } = useSearchCache();
  const { addToRecentSearches } = useRecentSearches();
  const { announcePolite } = useAnnouncer();
  const savedTorrentsState = useSavedTorrents();
  const indexerProfilesState = useIndexerProfiles();
  const savedSearchesState = useSavedSearches();
  const downloadClientsState = useDownloadClients();

  const {
    indexers,
    loading: indexersLoading,
    error: indexersError,
    refetch: rawRefetchIndexers,
  } = useIndexers();

  const refetchIndexers = useCallback(
    (refresh?: boolean) => {
      clearCache();
      return rawRefetchIndexers(refresh);
    },
    [clearCache, rawRefetchIndexers]
  );

  const [persistedIndexerSelection, setPersistedIndexerSelection] =
    useLocalStorage<IndexerSelectionState>("jackett-indexer-selection", {
      selectedIndexers: [],
      searchMode: "all",
    });

  // When a shared URL specifies `indexers=...`, use it as a transient override
  // without overwriting the user's saved localStorage preferences until they change the selector.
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

  const [selectedCategories, setSelectedCategories] = useState<number[]>(
    initialUrlState.categories
  );
  const [selectedIndexerFilters, setSelectedIndexerFilters] = useState<
    string[]
  >(initialUrlState.fi);
  const [filterInput, setFilterInputState] = useState<string>(
    initialUrlState.f
  );
  const [sortField, setSortFieldState] = useState<SortField>(
    initialUrlState.sort
  );
  const [sortDirection, setSortDirectionState] = useState<SortDirection>(
    initialUrlState.dir
  );
  const [facetFilters, setFacetFiltersState] = useState<StructuredFacetFilters>(
    initialUrlState.facets
  );
  const [activeSearchQuery, setActiveSearchQuery] = useState(initialUrlState.q);

  const searchFormRef = useRef<SearchFormHandle | null>(null);
  const initialMountRanRef = useRef(false);

  const currentSnapshot: SearchSyncStateSnapshot = {
    activeSearchQuery,
    indexerSelection,
    selectedCategories,
    selectedIndexerFilters,
    filterInput,
    sortField,
    sortDirection,
    facetFilters,
  };
  const stateRef = useRef<SearchSyncStateSnapshot>(currentSnapshot);
  stateRef.current = currentSnapshot;

  const {
    addResultToBatch,
    processBatch,
    cleanupBatches,
    getGroupedResults,
    seedGroupedResults,
  } = useResultBatching({ setResults });

  const {
    fetchDataJackett,
    retryFailedIndexers,
    cancelSearch,
    resetSearch,
    cleanupSearch,
    indexerStatuses,
  } = useSearch({
    indexerSelection,
    indexers,
    setResults,
    setLoading,
    setError,
    setInfo,
    getCachedResults,
    setCachedResults,
    processBatch,
    addResultToBatch,
    cleanupBatches,
    getGroupedResults,
    seedGroupedResults,
  });

  const {
    buildUrlState,
    writeUrlState,
    handleIndexerFilterToggle,
    handleClearIndexerFilters,
    setFilterInput,
    handleSortChange,
    setFacetFilters,
    handleCategoriesChange,
  } = useSearchUrlSync({
    initialUrlState,
    stateRef,
    initialMountRanRef,
    searchFormRef,
    persistedIndexerSelection,
    addToRecentSearches,
    fetchDataJackett,
    resetSearch,
    setActiveSearchQuery,
    setSelectedCategories,
    setSelectedIndexerFilters,
    setFilterInputState,
    setSortFieldState,
    setSortDirectionState,
    setFacetFiltersState,
    setUrlIndexerOverride,
    setHasSearched,
    setResults,
    setError,
    setInfo,
  });

  useIndexerReconciliation({
    indexers,
    selectedIndexerFilters,
    setSelectedIndexerFilters,
    urlIndexerOverride,
    setUrlIndexerOverride,
    persistedIndexerSelection,
    setPersistedIndexerSelection,
    setInfo,
    announcePolite,
  });

  const {
    handleCopy,
    handleBulkCopyMagnets,
    handleExportMagnetsTxt,
    handleCopySearchLink,
  } = useClipboardExportActions();

  const fetchDataJackettWrapper = useCallback(
    (
      queryOverride?: string,
      options?: {
        categoriesOverride?: number[];
        indexerSelectionOverride?: IndexerSelectionState;
      }
    ) => {
      const s = stateRef.current;
      const query =
        typeof queryOverride === "string" ? queryOverride : s.activeSearchQuery;
      const trimmed = query.trim();
      if (!trimmed) return;

      const effectiveCategories =
        options?.categoriesOverride ?? s.selectedCategories;
      const effectiveSelection =
        options?.indexerSelectionOverride ?? s.indexerSelection;

      const targetIndexers =
        effectiveSelection.searchMode === "selected"
          ? effectiveSelection.selectedIndexers
          : [];

      addToRecentSearches(trimmed, {
        ...(effectiveCategories.length > 0
          ? { categories: effectiveCategories }
          : {}),
        ...(targetIndexers.length > 0 ? { indexers: targetIndexers } : {}),
      });
      setActiveSearchQuery(trimmed);
      setHasSearched(true);
      setSelectedIndexerFilters([]);

      writeUrlState(
        buildUrlState({
          q: trimmed,
          indexers: targetIndexers,
          categories: effectiveCategories,
          fi: [],
        }),
        "push"
      );

      fetchDataJackett(trimmed, {
        categories: effectiveCategories,
        indexerSelectionOverride: effectiveSelection,
      });
    },
    [addToRecentSearches, buildUrlState, fetchDataJackett, writeUrlState]
  );

  const applySearchState = useCallback(
    (nextState: UrlSearchState) => {
      const trimmedQ = nextState.q.trim();
      if (!trimmedQ) return;

      const liveIds =
        indexers.length > 0 ? new Set(indexers.map((idx) => idx.id)) : null;
      const validTargetIndexers = liveIds
        ? nextState.indexers.filter((id) => liveIds.has(id))
        : nextState.indexers;
      const validFi = liveIds
        ? nextState.fi.filter((id) => liveIds.has(id))
        : nextState.fi;

      const nextSelection: IndexerSelectionState =
        validTargetIndexers.length > 0
          ? { selectedIndexers: validTargetIndexers, searchMode: "selected" }
          : { selectedIndexers: [], searchMode: "all" };

      const normalizedFacets: StructuredFacetFilters = {
        ...DEFAULT_FACET_FILTERS,
        ...nextState.facets,
      };

      setUrlIndexerOverride(null);
      setPersistedIndexerSelection(nextSelection);
      setActiveSearchQuery(trimmedQ);
      searchFormRef.current?.setQuery(trimmedQ);
      setSelectedCategories(nextState.categories);
      setSelectedIndexerFilters(validFi);
      setFilterInputState(nextState.f);
      setSortFieldState(nextState.sort);
      setSortDirectionState(nextState.dir);
      setFacetFiltersState(normalizedFacets);
      setHasSearched(true);

      addToRecentSearches(trimmedQ, {
        ...(nextState.categories.length > 0
          ? { categories: nextState.categories }
          : {}),
        ...(validTargetIndexers.length > 0
          ? { indexers: validTargetIndexers }
          : {}),
      });

      writeUrlState(
        {
          q: trimmedQ,
          indexers: validTargetIndexers,
          categories: nextState.categories,
          fi: validFi,
          f: nextState.f,
          sort: nextState.sort,
          dir: nextState.dir,
          facets: normalizedFacets,
        },
        "push"
      );

      fetchDataJackett(trimmedQ, {
        categories: nextState.categories,
        indexerSelectionOverride: nextSelection,
      });
    },
    [
      addToRecentSearches,
      fetchDataJackett,
      indexers,
      setPersistedIndexerSelection,
      writeUrlState,
    ]
  );

  const notifyInfo = useCallback(
    (message: string) => {
      setInfo(message);
      announcePolite(message);
    },
    [announcePolite]
  );

  const handleSearchAllIndexers = useCallback(() => {
    const nextSelection: IndexerSelectionState = {
      ...stateRef.current.indexerSelection,
      searchMode: "all",
    };
    setIndexerSelection(nextSelection);
    if (stateRef.current.activeSearchQuery.trim()) {
      fetchDataJackettWrapper(stateRef.current.activeSearchQuery, {
        indexerSelectionOverride: nextSelection,
      });
    }
  }, [fetchDataJackettWrapper, setIndexerSelection]);

  const handleClearSearch = useCallback(() => {
    resetSearch();
    setActiveSearchQuery("");
    searchFormRef.current?.setQuery("");
    setHasSearched(false);
    setResults([]);
    setError(null);
    setInfo(null);
    setUrlIndexerOverride(null);
    setSelectedCategories([]);
    setSelectedIndexerFilters([]);
    setFilterInputState("");
    setSortFieldState(DEFAULT_SORT_FIELD);
    setSortDirectionState(DEFAULT_SORT_DIR);
    setFacetFiltersState(DEFAULT_FACET_FILTERS);
    writeUrlState(parseUrlSearchState(""), "push");
    announcePolite("Returned to homepage");
    searchFormRef.current?.focus();
  }, [announcePolite, resetSearch, writeUrlState]);

  const handleRetryFailedIndexers = useCallback(
    (failedIds: string[]) => {
      if (!stateRef.current.activeSearchQuery.trim() || failedIds.length === 0)
        return;
      retryFailedIndexers(stateRef.current.activeSearchQuery, failedIds, {
        categories: stateRef.current.selectedCategories,
        force: true,
      });
    },
    [retryFailedIndexers]
  );

  // Clean up the active search stream and batches on component unmount
  useEffect(() => {
    return () => {
      initialMountRanRef.current = false;
      cleanupSearch();
    };
  }, [cleanupSearch]);

  // Focus search input on initial mount (only when not hydrating an active URL search)
  useEffect(() => {
    if (!initialUrlState.q.trim()) {
      searchFormRef.current?.focus();
    }
  }, [initialUrlState.q]);

  // Global Ctrl+K / Cmd+K keyboard shortcut to focus search input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (shouldFocusSearchOnKeyDown(e)) {
        e.preventDefault();
        searchFormRef.current?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  return {
    results,
    loading,
    error,
    info,
    hasSearched,
    activeSearchQuery,
    initialQuery: initialUrlState.q,
    indexerSelection,
    setIndexerSelection,
    selectedCategories,
    setSelectedCategories: handleCategoriesChange,
    indexers,
    indexersLoading,
    indexersError,
    refetchIndexers,
    indexerStatuses,
    selectedIndexerFilters,
    handleIndexerFilterToggle,
    handleClearIndexerFilters,
    filterInput,
    setFilterInput,
    sortField,
    sortDirection,
    handleSortChange,
    facetFilters,
    setFacetFilters,
    fetchDataJackettWrapper,
    handleSearchAllIndexers,
    handleClearSearch,
    handleRetryFailedIndexers,
    cancelSearch,
    handleCopy,
    handleBulkCopyMagnets,
    handleExportMagnetsTxt,
    handleCopySearchLink,
    applySearchState,
    buildUrlState,
    notifyInfo,
    savedTorrentsState,
    indexerProfilesState,
    savedSearchesState,
    downloadClientsState,
    searchFormRef,
  };
};
