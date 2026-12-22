import { useCallback } from "react";

import { hasStructuredMediaId } from "@/lib/structuredSearch";
import { formatBrowseLabel } from "@/lib/torznabCategories";

import { DEFAULT_SSE_INACTIVITY_TIMEOUT_MS } from "../lib/sseClient";
import { buildSearchCacheKey } from "../lib/sseSearchHelpers";
import type { Indexer, IndexerSelectionState } from "../types/indexer";
import type {
  JackettSearchResult,
  SearchMode,
  StructuredSearchParams,
} from "../types/search";
import { useAnnouncer } from "./useAnnouncer";
import { useIndexerStatusTracker } from "./useIndexerStatusTracker";
import { useSearchStream } from "./useSearchStream";

interface UseSearchProps {
  indexerSelection: IndexerSelectionState;
  indexers?: Indexer[];
  setResults: (results: JackettSearchResult[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setInfo: (info: string | null) => void;
  getCachedResults: (cacheKey: string) => JackettSearchResult[] | null;
  setCachedResults: (cacheKey: string, results: JackettSearchResult[]) => void;
  processBatch: () => void;
  addResultToBatch: (result: JackettSearchResult) => void;
  cleanupBatches: (options?: { preserveGrouped?: boolean }) => void;
  getGroupedResults?: () => JackettSearchResult[];
  seedGroupedResults?: (results: JackettSearchResult[]) => void;
  inactivityTimeoutMs?: number;
}

export function useSearch({
  indexerSelection,
  indexers = [],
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
  inactivityTimeoutMs = DEFAULT_SSE_INACTIVITY_TIMEOUT_MS,
}: UseSearchProps) {
  const { announcePolite, announceAssertive } = useAnnouncer();
  const {
    indexerStatuses,
    initStreamStatuses,
    backfillPendingIndexers,
    recordResultIndexer,
    markIndexerComplete,
    markIndexerFailed,
    reconcilePendingStatuses,
    applySearchCompleteSummary,
    seedCachedStatuses,
    clearTrackedRefs,
    resetStatuses,
  } = useIndexerStatusTracker();

  const {
    abortActiveStream,
    invalidateStream,
    executeStream,
    getSearchGeneration,
  } = useSearchStream({
    indexers,
    setResults,
    setLoading,
    setError,
    setInfo,
    setCachedResults,
    processBatch,
    addResultToBatch,
    cleanupBatches,
    getGroupedResults,
    inactivityTimeoutMs,
    announcePolite,
    announceAssertive,
    initStreamStatuses,
    backfillPendingIndexers,
    recordResultIndexer,
    markIndexerComplete,
    markIndexerFailed,
    reconcilePendingStatuses,
    applySearchCompleteSummary,
  });

  // Function to fetch data from Jackett
  const fetchDataJackett = useCallback(
    (
      query: string,
      options?: {
        categories?: number[];
        indexerSelectionOverride?: IndexerSelectionState;
        structured?: StructuredSearchParams | undefined;
        mode?: SearchMode | undefined;
      }
    ): void => {
      const trimmedQuery = query.trim();
      const hasMediaId = hasStructuredMediaId(options?.structured);
      const hasCategories = Boolean(
        options?.categories && options.categories.length > 0
      );
      const isBrowse =
        options?.mode === "browse" ||
        (!trimmedQuery && !hasMediaId && hasCategories);
      if (!trimmedQuery && !hasMediaId && !isBrowse) return;

      // Always close any active stream and clear pending batches first
      abortActiveStream();
      cleanupBatches();

      const effectiveSelection =
        options?.indexerSelectionOverride ?? indexerSelection;
      const effectiveMode: SearchMode | undefined = isBrowse
        ? "browse"
        : options?.mode;
      const { cacheKey, useSelected, sortedCategories } = buildSearchCacheKey(
        trimmedQuery,
        effectiveSelection,
        options?.categories,
        options?.structured,
        effectiveMode
      );

      setError(null);
      setInfo(null);

      const displayQuery =
        trimmedQuery ||
        (isBrowse
          ? formatBrowseLabel(sortedCategories)
          : options?.structured?.imdbId ||
            (options?.structured?.tmdbId
              ? `TMDb ${options.structured.tmdbId}`
              : options?.structured?.tvdbId
                ? `TVDB ${options.structured.tvdbId}`
                : "media search"));

      // Check 5-minute client cache
      const cachedResults = getCachedResults(cacheKey);
      if (cachedResults && cachedResults.length > 0) {
        invalidateStream(cachedResults);
        seedGroupedResults?.(cachedResults);
        setResults(cachedResults);
        seedCachedStatuses(cachedResults);
        setLoading(false);
        announcePolite(
          `Showing ${cachedResults.length} cached result${cachedResults.length === 1 ? "" : "s"} for ${displayQuery}`
        );
        return;
      }

      if (useSelected && effectiveSelection.selectedIndexers.length > 1) {
        const multiMsg = `Searching ${effectiveSelection.selectedIndexers.length} indexers: ${effectiveSelection.selectedIndexers.join(", ")}...`;
        setInfo(multiMsg);
        announcePolite(multiMsg);
      } else {
        announcePolite(
          isBrowse
            ? `Browsing ${displayQuery}...`
            : `Searching for ${displayQuery}...`
        );
      }

      void executeStream({
        query: trimmedQuery,
        targetMode: useSelected ? "selected" : "all",
        targetIndexers: useSelected
          ? [...effectiveSelection.selectedIndexers]
          : [],
        categories: sortedCategories,
        structured: options?.structured,
        mode: effectiveMode,
        force: false,
        cacheKey,
        mergeWithExisting: false,
      });
    },
    [
      abortActiveStream,
      announcePolite,
      cleanupBatches,
      executeStream,
      getCachedResults,
      indexerSelection,
      invalidateStream,
      seedCachedStatuses,
      seedGroupedResults,
      setError,
      setInfo,
      setLoading,
      setResults,
    ]
  );

  const retryFailedIndexers = useCallback(
    (
      query: string,
      failedIds: string[],
      options?: {
        categories?: number[];
        structured?: StructuredSearchParams | undefined;
        mode?: SearchMode | undefined;
        force?: boolean;
      }
    ): void => {
      const trimmedQuery = query.trim();
      const hasMediaId = hasStructuredMediaId(options?.structured);
      const hasCategories = Boolean(
        options?.categories && options.categories.length > 0
      );
      const isBrowse =
        options?.mode === "browse" ||
        (!trimmedQuery && !hasMediaId && hasCategories);
      if (
        (!trimmedQuery && !hasMediaId && !isBrowse) ||
        failedIds.length === 0
      ) {
        return;
      }

      const retryMsg = `Retrying ${failedIds.length} failed indexer${failedIds.length > 1 ? "s" : ""}: ${failedIds.join(", ")}...`;
      setInfo(retryMsg);
      announcePolite(retryMsg);

      const sortedCategories = options?.categories
        ? Array.from(new Set(options.categories)).sort((a, b) => a - b)
        : [];

      void executeStream({
        query: trimmedQuery,
        targetMode: "selected",
        targetIndexers: [...failedIds],
        categories: sortedCategories,
        structured: options?.structured,
        mode: isBrowse ? "browse" : options?.mode,
        force: options?.force ?? true,
        cacheKey: null,
        mergeWithExisting: true,
      });
    },
    [announcePolite, executeStream, setInfo]
  );

  // Function to cancel ongoing search
  const cancelSearch = useCallback((): void => {
    invalidateStream({ preserveAccumulated: true });
    abortActiveStream();
    processBatch();
    cleanupBatches({ preserveGrouped: true });
    reconcilePendingStatuses("cancelled");
    setLoading(false);
    const cancelMsg = "Search cancelled by user";
    setInfo(cancelMsg);
    announcePolite(cancelMsg);
  }, [
    abortActiveStream,
    announcePolite,
    cleanupBatches,
    invalidateStream,
    processBatch,
    reconcilePendingStatuses,
    setInfo,
    setLoading,
  ]);

  // Reset search stream and per-indexer statuses cleanly (used when returning home / clearing search)
  const resetSearch = useCallback((): void => {
    invalidateStream();
    abortActiveStream();
    cleanupBatches();
    resetStatuses();
    setLoading(false);
  }, [
    abortActiveStream,
    cleanupBatches,
    invalidateStream,
    resetStatuses,
    setLoading,
  ]);

  // Cleanup effect for unmount
  const cleanupSearch = useCallback((): void => {
    invalidateStream();
    abortActiveStream();
    cleanupBatches();
    clearTrackedRefs();
    setLoading(false);
  }, [
    abortActiveStream,
    cleanupBatches,
    clearTrackedRefs,
    invalidateStream,
    setLoading,
  ]);

  return {
    fetchDataJackett,
    retryFailedIndexers,
    cancelSearch,
    resetSearch,
    cleanupSearch,
    indexerStatuses,
    getSearchGeneration,
  };
}
