import { useCallback, useEffect, useRef } from "react";

import { getApiBaseUrl } from "../lib/api";
import { mergeGroupedResults } from "../lib/mirrorGrouping";
import { normalizeSearchResult } from "../lib/resultNormalizer";
import { type SSEFrame, SSETimeoutError, streamSSE } from "../lib/sseClient";
import {
  buildSearchStreamRequest,
  extractFailedEntries,
  parseIndexerErrorPayload,
} from "../lib/sseSearchHelpers";
import type { Indexer } from "../types/indexer";
import type {
  JackettSearchResult,
  SearchCompleteSummary,
  SearchMode,
  StructuredSearchParams,
} from "../types/search";

export interface ExecuteStreamParams {
  query: string;
  targetMode: "all" | "selected";
  targetIndexers: string[];
  categories?: number[];
  structured?: StructuredSearchParams | undefined;
  mode?: SearchMode | undefined;
  force?: boolean;
  cacheKey: string | null;
  mergeWithExisting: boolean;
}

interface UseSearchStreamProps {
  indexers: Indexer[];
  setResults: (results: JackettSearchResult[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setInfo: (info: string | null) => void;
  setCachedResults: (cacheKey: string, results: JackettSearchResult[]) => void;
  processBatch: () => void;
  addResultToBatch: (result: JackettSearchResult) => void;
  cleanupBatches: (options?: { preserveGrouped?: boolean }) => void;
  getGroupedResults?: (() => JackettSearchResult[]) | undefined;
  inactivityTimeoutMs: number;
  announcePolite: (message: string) => void;
  announceAssertive: (message: string) => void;
  initStreamStatuses: (
    initialIds: string[],
    mergeWithExisting: boolean
  ) => void;
  backfillPendingIndexers?: ((discoveredIds: string[]) => void) | undefined;
  recordResultIndexer: (indexerId: string) => void;
  markIndexerComplete: (indexerId: string) => void;
  markIndexerFailed: (indexerId: string, errorMessage: string) => void;
  reconcilePendingStatuses: (
    targetStatus: "failed" | "cancelled",
    errorReason?: string
  ) => void;
  applySearchCompleteSummary: (
    summary: SearchCompleteSummary | null,
    scopedTargetIds: Set<string> | null
  ) => void;
}

export function useSearchStream({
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
}: UseSearchStreamProps) {
  const abortControllerRef = useRef<AbortController | null>(null);
  const searchIdRef = useRef<number>(0);
  const activeAllIndexersSearchIdRef = useRef<number | null>(null);
  const accumulatedResultsRef = useRef<JackettSearchResult[]>([]);

  useEffect(() => {
    if (
      activeAllIndexersSearchIdRef.current !== null &&
      activeAllIndexersSearchIdRef.current === searchIdRef.current &&
      abortControllerRef.current !== null &&
      !abortControllerRef.current.signal.aborted &&
      indexers.length > 0
    ) {
      backfillPendingIndexers?.(indexers.map((idx) => idx.id));
    }
  }, [backfillPendingIndexers, indexers]);

  const abortActiveStream = useCallback(() => {
    activeAllIndexersSearchIdRef.current = null;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const invalidateStream = useCallback(
    (
      seedOrOptions?: JackettSearchResult[] | { preserveAccumulated?: boolean }
    ) => {
      activeAllIndexersSearchIdRef.current = null;
      searchIdRef.current++;
      if (Array.isArray(seedOrOptions)) {
        accumulatedResultsRef.current = [...seedOrOptions];
      } else if (seedOrOptions?.preserveAccumulated) {
        return;
      } else {
        accumulatedResultsRef.current = [];
      }
    },
    []
  );

  const executeStream = useCallback(
    async ({
      query,
      targetMode,
      targetIndexers,
      categories = [],
      structured,
      mode,
      force = false,
      cacheKey,
      mergeWithExisting,
    }: ExecuteStreamParams) => {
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

      const scopedTargetIds =
        targetMode === "selected" && targetIndexers.length > 0
          ? new Set(targetIndexers)
          : null;
      activeAllIndexersSearchIdRef.current =
        scopedTargetIds === null ? currentSearchId : null;
      const initialIds =
        scopedTargetIds !== null
          ? targetIndexers
          : indexers.map((idx) => idx.id);

      initStreamStatuses(initialIds, mergeWithExisting);

      const {
        url: searchUrl,
        method,
        body,
      } = buildSearchStreamRequest({
        baseUrl: getApiBaseUrl(),
        query,
        targetMode,
        targetIndexers,
        categories,
        structured: structured ?? null,
        mode: mode ?? null,
        force,
      });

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
                recordResultIndexer(normalized.IndexerId);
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
            markIndexerComplete(indexerId);
          }
          return;
        }

        if (eventName === "indexer_error") {
          const { indexerId, errorMessage } = parseIndexerErrorPayload(rawData);
          if (indexerId) {
            failedIndexerIds.add(indexerId);
            markIndexerFailed(indexerId, errorMessage);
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

          if (summary) {
            for (const entry of extractFailedEntries(summary)) {
              failedIndexerIds.add(entry.indexerId);
            }
            if (
              summary.indexer &&
              (summary.status === "failed" || summary.status === "error")
            ) {
              failedIndexerIds.add(summary.indexer);
            }
          }

          applySearchCompleteSummary(summary, scopedTargetIds);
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
        if (
          currentSearchId !== searchIdRef.current ||
          completedCleanly ||
          streamErrored
        ) {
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
        if (activeAllIndexersSearchIdRef.current === currentSearchId) {
          activeAllIndexersSearchIdRef.current = null;
        }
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
      applySearchCompleteSummary,
      cleanupBatches,
      getGroupedResults,
      inactivityTimeoutMs,
      indexers,
      initStreamStatuses,
      markIndexerComplete,
      markIndexerFailed,
      processBatch,
      reconcilePendingStatuses,
      recordResultIndexer,
      setCachedResults,
      setError,
      setInfo,
      setLoading,
      setResults,
    ]
  );

  const getSearchGeneration = useCallback(() => searchIdRef.current, []);

  return {
    abortActiveStream,
    invalidateStream,
    executeStream,
    getSearchGeneration,
  };
}
