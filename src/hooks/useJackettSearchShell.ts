import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { SearchFormHandle } from "@/components/SearchForm";
import { preloadResultsChunks } from "@/components/jackettLazyChunks";
import type { DownloadsSubsystemSnapshot } from "@/components/lazy/DownloadsSubsystemController";
import type { SearchPipelineHandle } from "@/components/lazy/SearchPipelineController";
import type { StudioAndListsSnapshot } from "@/components/lazy/StudioAndListsController";
import type { StudioTab } from "@/components/studio/QualityRulesStudioModal";
import { useAnnouncer } from "@/hooks/useAnnouncer";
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
  type SortDirection,
  type SortField,
  type UrlSearchState,
  parseUrlSearchState,
} from "@/hooks/useUrlSearchState";
import type { JackettBackupPayload } from "@/lib/backupUtils";
import {
  DEFAULT_INDEXER_SELECTION,
  sanitizeIndexerSelection,
} from "@/lib/indexerSelectionSanitizer";
import type { IndexerStatusSummary } from "@/lib/indexerStatusSummary";
import { readInitialSavedTorrentsCount } from "@/lib/savedTorrentsCount";
import { shouldFocusSearchOnKeyDown } from "@/lib/searchActionHelpers";
import {
  type PendingSearchAction,
  applyShellBackupImport,
  buildUrlStateFromSnapshot,
  bulkCopyMagnetsFallback,
  copySingleFallback,
  dispatchPipelineAction,
  exportMagnetsTxtFallback,
} from "@/lib/shellFallbackActions";
import {
  formatRecentEntryLabel,
  recentEntryToUrlSearchState,
} from "@/lib/structuredSearchDisplay";
import type { IndexerSelectionState } from "@/types/indexer";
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
  const [isDownloadsDrawerOpen, setIsDownloadsDrawerOpen] = useState(false);
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [pendingStudioTab, setPendingStudioTab] = useState<StudioTab | null>(
    null
  );
  const [searchPipelineMounted, setSearchPipelineMounted] =
    useState(hasInitialUrlSearch);
  const [downloadsMounted, setDownloadsMounted] = useState(hasInitialUrlSearch);
  const [statusBarState, setStatusBarState] = useState<{
    summary: IndexerStatusSummary | null;
    browseLabel: string | undefined;
  }>({ summary: null, browseLabel: undefined });
  const [downloadsSnapshot, setDownloadsSnapshot] =
    useState<DownloadsSubsystemSnapshot | null>(null);
  const [studioSnapshot, setStudioSnapshot] =
    useState<StudioAndListsSnapshot | null>(null);
  const [initialSavedCount] = useState<number>(() =>
    readInitialSavedTorrentsCount()
  );

  const savedButtonRef = useRef<HTMLButtonElement | null>(null);
  const downloadsButtonRef = useRef<HTMLButtonElement | null>(null);
  const backupButtonRef = useRef<HTMLButtonElement | null>(null);
  const searchFormRef = useRef<SearchFormHandle | null>(null);
  const initialMountRanRef = useRef(false);
  const pipelineActionsRef = useRef<SearchPipelineHandle | null>(null);
  const pendingActionsRef = useRef<PendingSearchAction[]>([]);

  const { addToRecentSearches } = useRecentSearches();
  const { announcePolite } = useAnnouncer();
  const indexerProfilesState = useIndexerProfiles();
  const savedSearchesState = useSavedSearches();
  const indexersState = useIndexers();

  const refetchIndexers = useCallback(
    (refresh?: boolean) => {
      pipelineActionsRef.current?.clearCache();
      return indexersState.refetch(refresh);
    },
    [indexersState]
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
    if (downloadsMounted) return;
    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const id = window.requestIdleCallback(() => setDownloadsMounted(true), {
        timeout: 1500,
      });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(() => setDownloadsMounted(true), 1500);
    return () => clearTimeout(timer);
  }, [downloadsMounted]);

  useEffect(() => {
    if (loading || hasInitialUrlSearch) preloadResultsChunks();
  }, [hasInitialUrlSearch, loading]);

  useEffect(() => {
    if (!initialUrlState.q.trim() && initialUrlState.mode !== "browse") {
      searchFormRef.current?.focus();
    }
  }, [initialUrlState.mode, initialUrlState.q]);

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

  useEffect(() => {
    if (pendingStudioTab && studioSnapshot) {
      studioSnapshot.studio.openStudio(pendingStudioTab);
      setPendingStudioTab(null);
    }
  }, [pendingStudioTab, studioSnapshot]);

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
    setDownloadsMounted(true);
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
  const handleCancelSearch = useCallback(
    () => pipelineActionsRef.current?.cancelSearch(),
    []
  );
  const handleCategoriesChange = useCallback((categories: number[]) => {
    if (pipelineActionsRef.current)
      pipelineActionsRef.current.handleCategoriesChange(categories);
    else setSelectedCategories(categories);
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
      else copySingleFallback(type, content);
    },
    []
  );

  const handleBulkCopyFallback = useCallback((items: JackettSearchResult[]) => {
    if (pipelineActionsRef.current)
      pipelineActionsRef.current.handleBulkCopyMagnets(items);
    else bulkCopyMagnetsFallback(items);
  }, []);

  const handleExportTxtFallback = useCallback(
    (items: JackettSearchResult[], filename = "jackett-magnets.txt") => {
      if (pipelineActionsRef.current)
        pipelineActionsRef.current.handleExportMagnetsTxt(items, filename);
      else exportMagnetsTxtFallback(items, filename);
    },
    []
  );

  const handleImportBackup = useCallback(
    (payload: JackettBackupPayload, mode: "merge" | "replace") => {
      applyShellBackupImport(payload, mode, {
        importProfiles: indexerProfilesState.importProfiles,
        importSavedSearches: savedSearchesState.importSavedSearches,
        importSavedTorrents:
          studioSnapshot?.savedTorrentsState.importSavedTorrents,
        importHiddenReleases:
          studioSnapshot?.hiddenReleasesState.importHiddenReleases,
        importCustomProfiles:
          studioSnapshot?.studio.qualityProfilesState.importCustomProfiles,
        importReleaseRules:
          studioSnapshot?.studio.releaseRulesState.importReleaseRules,
        importDownloadClientPrefs:
          downloadsSnapshot?.downloadClientsState.importDownloadClientPrefs,
        setQualityPreset:
          pipelineActionsRef.current?.handleQualityPresetChange ??
          setQualityPresetState,
        notifyInfo,
      });
    },
    [
      downloadsSnapshot?.downloadClientsState.importDownloadClientPrefs,
      indexerProfilesState.importProfiles,
      notifyInfo,
      savedSearchesState.importSavedSearches,
      studioSnapshot?.hiddenReleasesState.importHiddenReleases,
      studioSnapshot?.savedTorrentsState.importSavedTorrents,
      studioSnapshot?.studio.qualityProfilesState.importCustomProfiles,
      studioSnapshot?.studio.releaseRulesState.importReleaseRules,
    ]
  );

  return {
    ...stateSnapshot,
    initialUrlState,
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
    isDownloadsDrawerOpen,
    setIsDownloadsDrawerOpen,
    savedDrawerOpen,
    setSavedDrawerOpen,
    backupModalOpen,
    setBackupModalOpen,
    pendingStudioTab,
    setPendingStudioTab,
    searchPipelineMounted,
    downloadsMounted,
    setDownloadsMounted,
    statusBarState,
    downloadsSnapshot,
    setDownloadsSnapshot,
    studioSnapshot,
    setStudioSnapshot,
    initialSavedCount,
    savedButtonRef,
    downloadsButtonRef,
    backupButtonRef,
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
    handleSaveRecentSearch,
    buildCurrentUrlState,
    handleCopyFallback,
    handleBulkCopyFallback,
    handleExportTxtFallback,
    handleImportBackup,
  };
}
