import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { SearchFormHandle } from "@/components/SearchForm";
import { shouldFocusSearchOnKeyDown } from "@/lib/searchActionHelpers";
import {
  DEFAULT_INDEXER_SELECTION,
  sanitizeIndexerSelection,
} from "@/lib/storageSanitizers";
import {
  formatRecentEntryLabel,
  recentEntryToUrlSearchState,
} from "@/lib/structuredSearchDisplay";
import { toast } from "@/lib/toast";
import {
  DEFAULT_QUALITY_PRESET,
  type JackettSearchResult,
  type QualityPresetId,
  type SearchMode,
  type StructuredFacetFilters,
  type StructuredSearchParams,
  hasStructuredMediaId,
  normalizeStructuredSearchParams,
} from "@/types/search";

import type { IndexerSelectionState } from "../types/indexer";
import { useAnnouncer } from "./useAnnouncer";
import { useClipboardExportActions } from "./useClipboardExportActions";
import { useDownloadClients } from "./useDownloadClients";
import { useDownloadQueue } from "./useDownloadQueue";
import { useHiddenReleases } from "./useHiddenReleases";
import { useIndexerProfiles } from "./useIndexerProfiles";
import { useIndexerReconciliation } from "./useIndexerReconciliation";
import { useIndexers } from "./useIndexers";
import { useJackettSearchActions } from "./useJackettSearchActions";
import { useLocalStorage } from "./usePersistentState";
import { type RecentSearchEntry, useRecentSearches } from "./useRecentSearches";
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
  type SortDirection,
  type SortField,
  type UrlSearchState,
  parseUrlSearchState,
} from "./useUrlSearchState";

export { shouldFocusSearchOnKeyDown };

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
    Boolean(
      initialUrlState.mode === "browse" ||
      initialUrlState.q.trim() ||
      hasStructuredMediaId(initialUrlState.structured)
    )
  );
  const [isDownloadsDrawerOpen, setIsDownloadsDrawerOpen] = useState(false);

  const { getCachedResults, setCachedResults, clearCache } = useSearchCache();
  const { addToRecentSearches } = useRecentSearches();
  const { announcePolite } = useAnnouncer();
  const savedTorrentsState = useSavedTorrents();
  const hiddenReleasesState = useHiddenReleases();
  const indexerProfilesState = useIndexerProfiles();
  const savedSearchesState = useSavedSearches();

  const queueRefreshRef = useRef<(() => void) | null>(null);
  const rawDownloadClientsState = useDownloadClients({
    onAfterSend: () => {
      queueRefreshRef.current?.();
    },
  });
  const downloadQueueState = useDownloadQueue({
    clientId: rawDownloadClientsState.selectedClientId,
    hasRemoteClient: rawDownloadClientsState.hasRemoteClient,
    isDrawerOpen: isDownloadsDrawerOpen,
    discoveryStatus: rawDownloadClientsState.status,
    persistedClientId: rawDownloadClientsState.persistedClientId,
  });
  queueRefreshRef.current = () => {
    void downloadQueueState.refresh();
  };

  const mergedSentKeys = useMemo(() => {
    const merged = new Set(rawDownloadClientsState.sentKeys);
    for (const hash of downloadQueueState.liveInfoHashes) {
      merged.add(hash);
    }
    return merged;
  }, [downloadQueueState.liveInfoHashes, rawDownloadClientsState.sentKeys]);

  const downloadClientsState = useMemo(
    () => ({
      ...rawDownloadClientsState,
      sentKeys: mergedSentKeys,
    }),
    [mergedSentKeys, rawDownloadClientsState]
  );

  const {
    indexers,
    healthOverrides: indexerHealthOverrides,
    loading: indexersLoading,
    hasLoaded: indexersLoaded,
    error: indexersError,
    refetch: rawRefetchIndexers,
    updateIndexerFromTest,
  } = useIndexers();

  const refetchIndexers = useCallback(
    (refresh?: boolean) => {
      clearCache();
      return rawRefetchIndexers(refresh);
    },
    [clearCache, rawRefetchIndexers]
  );

  const [persistedIndexerSelection, setPersistedIndexerSelection] =
    useLocalStorage<IndexerSelectionState>(
      "jackett-indexer-selection",
      DEFAULT_INDEXER_SELECTION,
      { sanitize: sanitizeIndexerSelection }
    );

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

  const searchFormRef = useRef<SearchFormHandle | null>(null);
  const initialMountRanRef = useRef(false);

  const currentSnapshot: SearchSyncStateSnapshot = {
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
    getSearchGeneration,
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
    handleQualityPresetChange,
    setFacetFilters,
    handleCategoriesChange,
  } = useSearchUrlSync({
    initialUrlState,
    stateRef,
    initialMountRanRef,
    searchFormRef,
    indexers,
    indexersLoaded,
    persistedIndexerSelection,
    addToRecentSearches,
    fetchDataJackett,
    getSearchGeneration,
    resetSearch,
    setActiveSearchQuery,
    setSearchMode,
    setSelectedCategories,
    setSelectedIndexerFilters,
    setFilterInputState,
    setSortFieldState,
    setSortDirectionState,
    setQualityPresetState,
    setStructuredParamsState,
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

  const {
    fetchDataJackettWrapper,
    handleBrowseLatest,
    handlePivotMediaSearch,
    applySearchState,
    notifyInfo,
    handleSearchAllIndexers,
    handleClearSearch,
    handleRetryFailedIndexers,
    handleReplayRecentSearch,
    handleRelaxStructured,
    handleClearCategoryAndSearch,
  } = useJackettSearchActions({
    stateRef,
    initialMountRanRef,
    searchFormRef,
    indexers,
    addToRecentSearches,
    buildUrlState,
    writeUrlState,
    fetchDataJackett,
    retryFailedIndexers,
    resetSearch,
    announcePolite,
    setIndexerSelection,
    setPersistedIndexerSelection,
    setUrlIndexerOverride,
    setActiveSearchQuery,
    setSearchMode,
    setSelectedCategories,
    setSelectedIndexerFilters,
    setFilterInputState,
    setSortFieldState,
    setSortDirectionState,
    setQualityPresetState,
    setStructuredParamsState,
    setFacetFiltersState,
    setHasSearched,
    setResults,
    setError,
    setInfo,
  });

  // Clean up the active search stream and batches on component unmount
  useEffect(() => {
    return () => {
      initialMountRanRef.current = false;
      cleanupSearch();
    };
  }, [cleanupSearch]);

  // Focus search input on initial mount (only when not hydrating an active URL search)
  useEffect(() => {
    if (!initialUrlState.q.trim() && initialUrlState.mode !== "browse") {
      searchFormRef.current?.focus();
    }
  }, [initialUrlState.mode, initialUrlState.q]);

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

  const handleHideResult = useCallback(
    (result: JackettSearchResult) => {
      const key = hiddenReleasesState.hideRelease(result);
      toast.info(`Hidden "${result.Title}"`, undefined, {
        label: "Undo",
        onClick: () => hiddenReleasesState.unhideKeys([key]),
      });
    },
    [hiddenReleasesState]
  );

  const handleHideMany = useCallback(
    (items: JackettSearchResult[]) => {
      const keys = hiddenReleasesState.hideMany(items);
      if (keys.length === 0) return;
      toast.info(
        `Hidden ${keys.length} release${keys.length === 1 ? "" : "s"}`,
        undefined,
        {
          label: "Undo",
          onClick: () => hiddenReleasesState.unhideKeys(keys),
        }
      );
    },
    [hiddenReleasesState]
  );

  const handleRestoreHidden = useCallback(() => {
    hiddenReleasesState.clearHidden();
    notifyInfo("Restored all hidden releases");
  }, [hiddenReleasesState, notifyInfo]);

  const handleSaveRecentSearch = useCallback(
    (entry: RecentSearchEntry) => {
      const label = formatRecentEntryLabel(entry);
      const saved = savedSearchesState.saveSearch(
        label,
        recentEntryToUrlSearchState(entry)
      );
      if (saved) {
        notifyInfo(`Saved search "${saved.name}"`);
      }
    },
    [notifyInfo, savedSearchesState]
  );

  return {
    results,
    loading,
    error,
    info,
    hasSearched,
    activeSearchQuery,
    searchMode,
    initialQuery: initialUrlState.q,
    indexerSelection,
    setIndexerSelection,
    selectedCategories,
    setSelectedCategories: handleCategoriesChange,
    indexers,
    indexerHealthOverrides,
    indexersLoading,
    indexersLoaded,
    indexersError,
    refetchIndexers,
    updateIndexerFromTest,
    indexerStatuses,
    selectedIndexerFilters,
    handleIndexerFilterToggle,
    handleClearIndexerFilters,
    filterInput,
    setFilterInput,
    sortField,
    sortDirection,
    handleSortChange,
    qualityPreset,
    handleQualityPresetChange,
    structuredParams,
    setStructuredParams: setStructuredParamsState,
    handlePivotMediaSearch,
    facetFilters,
    setFacetFilters,
    fetchDataJackettWrapper,
    handleBrowseLatest,
    handleSearchAllIndexers,
    handleClearSearch,
    handleRetryFailedIndexers,
    handleReplayRecentSearch,
    handleRelaxStructured,
    handleClearCategoryAndSearch,
    handleSaveRecentSearch,
    cancelSearch,
    handleCopy,
    handleBulkCopyMagnets,
    handleExportMagnetsTxt,
    handleCopySearchLink,
    applySearchState,
    buildUrlState,
    notifyInfo,
    savedTorrentsState,
    hiddenReleasesState,
    handleHideResult,
    handleHideMany,
    handleRestoreHidden,
    indexerProfilesState,
    savedSearchesState,
    downloadClientsState,
    downloadQueueState,
    isDownloadsDrawerOpen,
    setIsDownloadsDrawerOpen,
    searchFormRef,
  };
};
