import { useCallback, useRef, useState } from "react";

import { getApiBaseUrl } from "../lib/api";
import { getResultMirrors, mergeGroupedResults } from "../lib/mirrorGrouping";
import { normalizeSearchResult } from "../lib/resultNormalizer";
import {
  DEFAULT_SSE_INACTIVITY_TIMEOUT_MS,
  type SSEFrame,
  SSETimeoutError,
  streamSSE,
} from "../lib/sseClient";
import type { Indexer, IndexerSelectionState } from "../types/indexer";
import type {
  IndexerSearchStatus,
  JackettSearchResult,
  SearchCompleteSummary,
} from "../types/search";
import { useAnnouncer } from "./useAnnouncer";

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

function parseIndexerErrorPayload(rawData: string): {
  indexerId: string | null;
  errorMessage: string;
} {
  const trimmed = rawData.trim();
  if (!trimmed) {
    return { indexerId: null, errorMessage: "Indexer search failed" };
  }

  // Handle JSON payload if a backend emits structured indexer_error
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        indexer?: string;
        indexer_id?: string;
        id?: string;
        error?: string;
        message?: string;
      };
      const id = parsed.indexer_id || parsed.indexer || parsed.id || null;
      const msg = parsed.error || parsed.message || trimmed;
      return { indexerId: id, errorMessage: msg };
    } catch {
      // Fall through to plain-text parsing
    }
  }

  // Common plain-text formats from jackett-python:
  // "Error searching <indexer_id>: <reason>"
  // "<indexer_id>: <reason>"
  // "Indexer '<indexer_id>' not found..."
  const errorSearchingMatch = trimmed.match(
    /^Error searching\s+([^\s:]+)\s*:\s*(.+)$/i
  );
  if (errorSearchingMatch?.[1]) {
    return {
      indexerId: errorSearchingMatch[1],
      errorMessage: errorSearchingMatch[2]?.trim() || trimmed,
    };
  }

  const colonIndex = trimmed.indexOf(":");
  if (colonIndex > 0 && colonIndex < 64) {
    const candidate = trimmed.slice(0, colonIndex).trim();
    const reason = trimmed.slice(colonIndex + 1).trim();
    if (candidate && !candidate.includes(" ")) {
      return {
        indexerId: candidate,
        errorMessage: reason || trimmed,
      };
    }
  }

  return { indexerId: null, errorMessage: trimmed };
}

function extractFailedEntries(
  summary: SearchCompleteSummary
): Array<{ indexerId: string; error?: string }> {
  if (!Array.isArray(summary.failed)) {
    return [];
  }

  const entries: Array<{ indexerId: string; error?: string }> = [];
  for (const item of summary.failed) {
    if (typeof item === "string" && item.trim()) {
      entries.push({ indexerId: item.trim() });
    } else if (item && typeof item === "object") {
      const id = item.indexer_id || item.indexer || item.id;
      if (typeof id === "string" && id.trim()) {
        const entry: { indexerId: string; error?: string } = {
          indexerId: id.trim(),
        };
        if (typeof item.error === "string" && item.error.trim()) {
          entry.error = item.error.trim();
        }
        entries.push(entry);
      }
    }
  }
  return entries;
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
  const abortControllerRef = useRef<AbortController | null>(null);
  const searchIdRef = useRef<number>(0);
  const accumulatedResultsRef = useRef<JackettSearchResult[]>([]);
  const indexerResultCountsRef = useRef<Map<string, number>>(new Map());
  const trackedIndexerIdsRef = useRef<Set<string>>(new Set());
  const [indexerStatuses, setIndexerStatuses] = useState<
    Record<string, IndexerSearchStatus>
  >({});

  const abortActiveStream = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const reconcilePendingStatuses = useCallback(
    (targetStatus: "failed" | "cancelled", errorReason?: string) => {
      const counts = indexerResultCountsRef.current;
      setIndexerStatuses((prev) => {
        let changed = false;
        const next: Record<string, IndexerSearchStatus> = {};
        for (const [id, entry] of Object.entries(prev)) {
          if (entry.status === "pending") {
            changed = true;
            const flushedCount = counts.get(id) ?? entry.resultCount;
            next[id] =
              targetStatus === "failed" && errorReason
                ? {
                    indexerId: id,
                    status: targetStatus,
                    resultCount: flushedCount,
                    error: errorReason,
                  }
                : {
                    indexerId: id,
                    status: targetStatus,
                    resultCount: flushedCount,
                  };
          } else {
            next[id] = entry;
          }
        }
        return changed ? next : prev;
      });
    },
    []
  );

  const executeStream = useCallback(
    async ({
      query,
      targetMode,
      targetIndexers,
      categories = [],
      force = false,
      cacheKey,
      mergeWithExisting,
    }: {
      query: string;
      targetMode: "all" | "selected";
      targetIndexers: string[];
      categories?: number[];
      force?: boolean;
      cacheKey: string | null;
      mergeWithExisting: boolean;
    }) => {
      abortActiveStream();
      if (mergeWithExisting) {
        cleanupBatches({ preserveGrouped: true });
      } else {
        cleanupBatches();
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      const currentSearchId = ++searchIdRef.current;

      if (!mergeWithExisting) {
        accumulatedResultsRef.current = [];
        setResults([]);
      }

      setLoading(true);
      setError(null);

      // Initialize per-indexer status entries and ref counters
      const scopedTargetIds =
        targetMode === "selected" && targetIndexers.length > 0
          ? new Set(targetIndexers)
          : null;
      const initialIds =
        scopedTargetIds !== null
          ? targetIndexers
          : indexers.map((idx) => idx.id);

      if (!mergeWithExisting) {
        indexerResultCountsRef.current.clear();
        trackedIndexerIdsRef.current.clear();
      }
      for (const id of initialIds) {
        indexerResultCountsRef.current.set(id, 0);
        trackedIndexerIdsRef.current.add(id);
      }

      setIndexerStatuses((prev) => {
        const next: Record<string, IndexerSearchStatus> = mergeWithExisting
          ? { ...prev }
          : {};
        for (const id of initialIds) {
          next[id] = {
            indexerId: id,
            status: "pending",
            resultCount: 0,
          };
        }
        return next;
      });

      const baseUrl = getApiBaseUrl();
      const params = new URLSearchParams();
      params.set("query", query);
      if (categories.length > 0) {
        params.set("categories", categories.join(","));
      }
      if (force) {
        params.set("force", "true");
      }

      const isSingleIndexer =
        targetMode === "selected" && targetIndexers.length === 1;
      if (!isSingleIndexer) {
        params.set("include_mirrors", "true");
      }

      let searchUrl = `${baseUrl}/search?${params.toString()}`;
      let method: "GET" | "POST" = "GET";
      let body: unknown = undefined;

      if (targetMode === "selected" && targetIndexers.length > 0) {
        if (isSingleIndexer) {
          const singleId = targetIndexers[0];
          searchUrl = `${baseUrl}/search/${encodeURIComponent(singleId!)}?${params.toString()}`;
        } else {
          searchUrl = `${baseUrl}/search/multiple?${params.toString()}`;
          method = "POST";
          body = { indexer_ids: targetIndexers };
        }
      }

      let completedCleanly = false;
      let streamErrored = false;
      const failedIndexerIds = new Set<string>();

      const handleFrame = (frame: SSEFrame) => {
        if (currentSearchId !== searchIdRef.current) return;

        const eventName = frame.event;
        const rawData = frame.data;

        if (eventName === "message" || eventName === "result") {
          const trimmed = rawData.trim();
          if (!trimmed || trimmed === "[DONE]") {
            return;
          }
          try {
            const parsed: unknown = JSON.parse(trimmed);
            const normalized = normalizeSearchResult(parsed);
            if (normalized) {
              accumulatedResultsRef.current.push(normalized);
              addResultToBatch(normalized);

              if (normalized.IndexerId) {
                const indexerId = normalized.IndexerId;
                const nextCount =
                  (indexerResultCountsRef.current.get(indexerId) ?? 0) + 1;
                indexerResultCountsRef.current.set(indexerId, nextCount);

                if (!trackedIndexerIdsRef.current.has(indexerId)) {
                  trackedIndexerIdsRef.current.add(indexerId);
                  setIndexerStatuses((prev) => {
                    const existing = prev[indexerId];
                    return {
                      ...prev,
                      [indexerId]: {
                        indexerId,
                        status:
                          existing?.status === "complete"
                            ? "complete"
                            : "pending",
                        resultCount: nextCount,
                      },
                    };
                  });
                }
              }
            }
          } catch (jsonError) {
            console.error("Failed to parse SSE result frame:", jsonError);
          }
          return;
        }

        if (eventName === "indexer_complete") {
          const indexerId = rawData.trim();
          if (indexerId) {
            trackedIndexerIdsRef.current.add(indexerId);
            const refCount = indexerResultCountsRef.current.get(indexerId);
            setIndexerStatuses((prev) => {
              const existing = prev[indexerId];
              const count = refCount ?? existing?.resultCount ?? 0;
              return {
                ...prev,
                [indexerId]: {
                  indexerId,
                  status: count > 0 ? "complete" : "empty",
                  resultCount: count,
                },
              };
            });
          }
          return;
        }

        if (eventName === "indexer_error") {
          const { indexerId, errorMessage } = parseIndexerErrorPayload(rawData);
          if (indexerId) {
            failedIndexerIds.add(indexerId);
            trackedIndexerIdsRef.current.add(indexerId);
            const refCount = indexerResultCountsRef.current.get(indexerId);
            setIndexerStatuses((prev) => {
              const existing = prev[indexerId];
              return {
                ...prev,
                [indexerId]: {
                  indexerId,
                  status: "failed",
                  resultCount: refCount ?? existing?.resultCount ?? 0,
                  error: errorMessage,
                },
              };
            });
          }
          return;
        }

        if (eventName === "error") {
          streamErrored = true;
          const message = rawData.trim() || "An error occurred during search";
          reconcilePendingStatuses("failed", message);
          processBatch();
          setError(message);
          setLoading(false);
          announceAssertive(message);
          controller.abort();
          return;
        }

        if (eventName === "search_complete" || eventName === "close") {
          completedCleanly = true;

          let summary: SearchCompleteSummary | null = null;
          const trimmed = rawData.trim();
          if (trimmed.startsWith("{")) {
            try {
              summary = JSON.parse(trimmed) as SearchCompleteSummary;
            } catch {
              // Ignore malformed/non-JSON summary payloads (e.g. legacy close)
            }
          }

          const summaryFailedEntries = summary
            ? extractFailedEntries(summary)
            : [];
          if (summary) {
            for (const entry of summaryFailedEntries) {
              failedIndexerIds.add(entry.indexerId);
            }
            if (
              summary.indexer &&
              (summary.status === "failed" || summary.status === "error")
            ) {
              failedIndexerIds.add(summary.indexer);
            }
          }

          const counts = new Map(indexerResultCountsRef.current);

          setIndexerStatuses((prev) => {
            const next: Record<string, IndexerSearchStatus> = { ...prev };

            if (summary?.completed) {
              for (const id of summary.completed) {
                const existing = next[id];
                const count = counts.get(id) ?? existing?.resultCount ?? 0;
                next[id] = {
                  indexerId: id,
                  status: count > 0 ? "complete" : "empty",
                  resultCount: count,
                };
              }
            }

            if (summary) {
              for (const entry of summaryFailedEntries) {
                const existing = next[entry.indexerId];
                next[entry.indexerId] = {
                  indexerId: entry.indexerId,
                  status: "failed",
                  resultCount:
                    counts.get(entry.indexerId) ?? existing?.resultCount ?? 0,
                  error:
                    entry.error ??
                    existing?.error ??
                    "Indexer failed to respond",
                };
              }

              if (summary.indexer && summary.status) {
                const existing = next[summary.indexer];
                const count =
                  counts.get(summary.indexer) ??
                  existing?.resultCount ??
                  summary.results_count ??
                  0;
                if (summary.status === "failed" || summary.status === "error") {
                  next[summary.indexer] = {
                    indexerId: summary.indexer,
                    status: "failed",
                    resultCount: count,
                    error:
                      summary.message ??
                      existing?.error ??
                      "Indexer search failed",
                  };
                } else {
                  next[summary.indexer] = {
                    indexerId: summary.indexer,
                    status: count > 0 ? "complete" : "empty",
                    resultCount: count,
                  };
                }
              }
            }

            // Reconcile any still-pending indexers within this stream's scope as finished
            for (const [id, entry] of Object.entries(next)) {
              if (
                entry.status === "pending" &&
                (scopedTargetIds === null || scopedTargetIds.has(id))
              ) {
                const count = counts.get(id) ?? entry.resultCount;
                next[id] = {
                  indexerId: id,
                  status: count > 0 ? "complete" : "empty",
                  resultCount: count,
                };
              }
            }

            return next;
          });

          processBatch();
          setLoading(false);

          if (failedIndexerIds.size > 0) {
            const failedList = Array.from(failedIndexerIds).join(", ");
            const failureSummary = `Search completed with ${failedIndexerIds.size} failed indexer${failedIndexerIds.size > 1 ? "s" : ""}: ${failedList}`;
            setInfo(failureSummary);
            announcePolite(failureSummary);
          } else {
            setInfo(null);
            if (
              !mergeWithExisting &&
              cacheKey &&
              accumulatedResultsRef.current.length > 0
            ) {
              const groupedSnapshot = getGroupedResults
                ? getGroupedResults()
                : mergeGroupedResults([], accumulatedResultsRef.current);
              if (groupedSnapshot.length > 0) {
                setCachedResults(cacheKey, groupedSnapshot);
              }
            }
            if (accumulatedResultsRef.current.length === 0) {
              announcePolite("Search finished with 0 results.");
            }
          }

          controller.abort();
        }
      };

      try {
        await streamSSE({
          url: searchUrl,
          method,
          body,
          signal: controller.signal,
          inactivityTimeoutMs,
          onEvent: handleFrame,
        });

        if (
          currentSearchId === searchIdRef.current &&
          !completedCleanly &&
          !streamErrored &&
          !controller.signal.aborted
        ) {
          const interruptedMessage =
            "Search connection interrupted before completion. Please retry.";
          reconcilePendingStatuses("failed", interruptedMessage);
          processBatch();
          setLoading(false);
          setError(interruptedMessage);
          announceAssertive(interruptedMessage);
        }
      } catch (err) {
        if (currentSearchId !== searchIdRef.current) {
          return;
        }

        if (completedCleanly || streamErrored) {
          return;
        }

        if (err instanceof SSETimeoutError) {
          reconcilePendingStatuses("failed", err.message);
          processBatch();
          setLoading(false);
          setError(err.message);
          announceAssertive(err.message);
          return;
        }

        if (err instanceof Error && err.name === "AbortError") {
          return;
        }

        const errorMessage =
          err instanceof Error ? err.message : "Error fetching search results";
        console.error("Search stream error:", err);
        reconcilePendingStatuses("failed", errorMessage);
        processBatch();
        setError(errorMessage);
        setLoading(false);
        announceAssertive(errorMessage);
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [
      abortActiveStream,
      addResultToBatch,
      announceAssertive,
      announcePolite,
      cleanupBatches,
      getGroupedResults,
      inactivityTimeoutMs,
      indexers,
      processBatch,
      reconcilePendingStatuses,
      setCachedResults,
      setError,
      setInfo,
      setLoading,
      setResults,
    ]
  );

  // Function to fetch data from Jackett
  const fetchDataJackett = useCallback(
    (
      query: string,
      options?: {
        categories?: number[];
        indexerSelectionOverride?: IndexerSelectionState;
      }
    ): void => {
      const trimmedQuery = query.trim();
      if (!trimmedQuery) return;

      // Always close any active stream and clear pending batches first
      abortActiveStream();
      cleanupBatches();

      const effectiveSelection =
        options?.indexerSelectionOverride ?? indexerSelection;
      const useSelected =
        effectiveSelection.searchMode === "selected" &&
        effectiveSelection.selectedIndexers.length > 0;

      // Build structured cache key so "all", "selected", and category filters never collide
      const mode = useSelected ? "selected" : "all";
      const normalizedQuery = trimmedQuery.toLowerCase();
      const sortedIndexers = useSelected
        ? [...effectiveSelection.selectedIndexers].sort()
        : [];
      const sortedCategories = options?.categories
        ? Array.from(new Set(options.categories)).sort((a, b) => a - b)
        : [];
      const cacheKey = JSON.stringify([
        mode,
        normalizedQuery,
        sortedIndexers,
        sortedCategories,
      ]);

      setError(null);
      setInfo(null);

      // Check 5-minute client cache
      const cachedResults = getCachedResults(cacheKey);
      if (cachedResults && cachedResults.length > 0) {
        // Invalidate any queued microtasks from a previously aborted stream
        searchIdRef.current++;
        accumulatedResultsRef.current = [...cachedResults];
        seedGroupedResults?.(cachedResults);
        setResults(cachedResults);
        const cachedStatuses: Record<string, IndexerSearchStatus> = {};
        indexerResultCountsRef.current.clear();
        trackedIndexerIdsRef.current.clear();
        for (const item of cachedResults) {
          for (const mirror of getResultMirrors(item)) {
            const existing = cachedStatuses[mirror.IndexerId];
            const count = (existing?.resultCount ?? 0) + 1;
            cachedStatuses[mirror.IndexerId] = {
              indexerId: mirror.IndexerId,
              status: "complete",
              resultCount: count,
            };
            indexerResultCountsRef.current.set(mirror.IndexerId, count);
            trackedIndexerIdsRef.current.add(mirror.IndexerId);
          }
        }
        setIndexerStatuses(cachedStatuses);
        setLoading(false);
        announcePolite(
          `Showing ${cachedResults.length} cached result${cachedResults.length === 1 ? "" : "s"} for ${trimmedQuery}`
        );
        return;
      }

      if (useSelected && effectiveSelection.selectedIndexers.length > 1) {
        const multiMsg = `Searching ${effectiveSelection.selectedIndexers.length} indexers: ${effectiveSelection.selectedIndexers.join(", ")}...`;
        setInfo(multiMsg);
        announcePolite(multiMsg);
      } else {
        announcePolite(`Searching for ${trimmedQuery}...`);
      }

      void executeStream({
        query: trimmedQuery,
        targetMode: useSelected ? "selected" : "all",
        targetIndexers: useSelected
          ? [...effectiveSelection.selectedIndexers]
          : [],
        categories: sortedCategories,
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
      options?: { categories?: number[]; force?: boolean }
    ): void => {
      const trimmedQuery = query.trim();
      if (!trimmedQuery || failedIds.length === 0) return;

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
        force: options?.force ?? true,
        cacheKey: null,
        mergeWithExisting: true,
      });
    },
    [announcePolite, executeStream, setInfo]
  );

  // Function to cancel ongoing search
  const cancelSearch = useCallback((): void => {
    searchIdRef.current++;
    abortActiveStream();
    cleanupBatches();
    reconcilePendingStatuses("cancelled");
    indexerResultCountsRef.current.clear();
    trackedIndexerIdsRef.current.clear();
    accumulatedResultsRef.current = [];
    setLoading(false);
    const cancelMsg = "Search cancelled by user";
    setInfo(cancelMsg);
    announcePolite(cancelMsg);
  }, [
    abortActiveStream,
    announcePolite,
    cleanupBatches,
    reconcilePendingStatuses,
    setInfo,
    setLoading,
  ]);

  // Reset search stream and per-indexer statuses cleanly (used when returning home / clearing search)
  const resetSearch = useCallback((): void => {
    searchIdRef.current++;
    abortActiveStream();
    cleanupBatches();
    indexerResultCountsRef.current.clear();
    trackedIndexerIdsRef.current.clear();
    accumulatedResultsRef.current = [];
    setIndexerStatuses({});
    setLoading(false);
  }, [abortActiveStream, cleanupBatches, setLoading]);

  // Cleanup effect for unmount
  const cleanupSearch = useCallback((): void => {
    searchIdRef.current++;
    abortActiveStream();
    cleanupBatches();
    indexerResultCountsRef.current.clear();
    trackedIndexerIdsRef.current.clear();
    accumulatedResultsRef.current = [];
    setLoading(false);
  }, [abortActiveStream, cleanupBatches, setLoading]);

  return {
    fetchDataJackett,
    retryFailedIndexers,
    cancelSearch,
    resetSearch,
    cleanupSearch,
    indexerStatuses,
  };
}
