import type { SavedSearchRecipe } from "@/lib/savedSearchNormalizer";
import type { SearchCompleteSummary } from "@/types/search";

import { getApiBaseUrl } from "./api";
import { normalizeSearchResult } from "./resultNormalizer";
import { getResultKey } from "./searchUtils";
import { streamSSE } from "./sseClient";
import {
  buildSearchStreamRequest,
  extractFailedEntries,
  parseIndexerErrorPayload,
} from "./sseSearchHelpers";

export const MAX_WATCHLIST_CONCURRENCY = 2;

export interface WatchlistRecipeCheckResult {
  recipeId: string;
  status: "ok" | "error";
  unseenCount?: number;
  totalCount?: number;
  error?: string;
}

export interface WatchlistBatchProgress {
  completed: number;
  total: number;
}

export function formatWatchlistAge(
  lastRunAt?: number,
  nowMs: number = Date.now()
): string {
  if (
    typeof lastRunAt !== "number" ||
    !Number.isFinite(lastRunAt) ||
    lastRunAt <= 0
  ) {
    return "Never run";
  }
  const diffSec = Math.max(0, Math.floor((nowMs - lastRunAt) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

export async function checkSingleSavedSearch(
  recipe: SavedSearchRecipe,
  signal: AbortSignal
): Promise<{ unseenCount: number; totalCount: number }> {
  if (signal.aborted) {
    throw new DOMException("The operation was aborted.", "AbortError");
  }

  const targetIndexers = recipe.state.indexers;
  const req = buildSearchStreamRequest({
    baseUrl: getApiBaseUrl(),
    query: recipe.state.q,
    targetMode: targetIndexers.length > 0 ? "selected" : "all",
    targetIndexers,
    categories: recipe.state.categories,
    structured: recipe.state.structured ?? null,
    mode: recipe.state.mode ?? "search",
  });

  const fetchedKeys = new Set<string>();
  const streamController = new AbortController();
  const onExternalAbort = () => streamController.abort();
  signal.addEventListener("abort", onExternalAbort, { once: true });

  let completedCleanly = false;
  let streamError: string | null = null;
  const failedIndexers = new Map<string, string>();

  try {
    await streamSSE({
      url: req.url,
      method: req.method,
      body: req.body,
      signal: streamController.signal,
      inactivityTimeoutMs: 45_000,
      onEvent: (frame) => {
        if (frame.event === "result" || frame.event === "message") {
          try {
            const parsed: unknown = JSON.parse(frame.data);
            const items = Array.isArray(parsed) ? parsed : [parsed];
            for (const raw of items) {
              const normalized = normalizeSearchResult(raw);
              if (normalized) {
                fetchedKeys.add(getResultKey(normalized));
              }
            }
          } catch {
            // Ignore malformed frames
          }
          return;
        }

        if (frame.event === "indexer_error") {
          const { indexerId, errorMessage } = parseIndexerErrorPayload(
            frame.data
          );
          failedIndexers.set(indexerId ?? "indexer", errorMessage);
          return;
        }

        if (frame.event === "error") {
          streamError =
            frame.data.trim() ||
            "An error occurred while checking saved search";
          streamController.abort();
          return;
        }

        if (frame.event === "search_complete" || frame.event === "close") {
          completedCleanly = true;
          const trimmed = frame.data.trim();
          if (trimmed.startsWith("{")) {
            try {
              const summary = JSON.parse(trimmed) as SearchCompleteSummary;
              for (const entry of extractFailedEntries(summary)) {
                failedIndexers.set(
                  entry.indexerId,
                  entry.error ?? "Indexer search failed"
                );
              }
              if (
                summary.indexer &&
                (summary.status === "failed" || summary.status === "error")
              ) {
                failedIndexers.set(summary.indexer, "Indexer search failed");
              }
            } catch {
              // Ignore non-JSON summary payloads (e.g. legacy close)
            }
          }
          streamController.abort();
        }
      },
    });
  } catch (err) {
    if (signal.aborted) {
      throw err;
    }
    const isInternalAbort =
      streamController.signal.aborted &&
      err instanceof Error &&
      err.name === "AbortError";
    if (!isInternalAbort) {
      throw err;
    }
  } finally {
    signal.removeEventListener("abort", onExternalAbort);
  }

  if (signal.aborted) {
    throw new DOMException("The operation was aborted.", "AbortError");
  }

  if (streamError) {
    throw new Error(streamError);
  }

  if (!completedCleanly) {
    throw new Error("Search stream ended before completion");
  }

  if (failedIndexers.size > 0) {
    const failedIds = Array.from(failedIndexers.keys()).join(", ");
    throw new Error(
      `Check failed for ${failedIndexers.size} indexer${failedIndexers.size === 1 ? "" : "s"}: ${failedIds}`
    );
  }

  const seenSet = new Set(recipe.lastSeenKeys ?? []);
  let unseenCount = 0;
  for (const key of fetchedKeys) {
    if (!seenSet.has(key)) {
      unseenCount += 1;
    }
  }

  return { unseenCount, totalCount: fetchedKeys.size };
}

export async function runWatchlistBatchCheck(
  recipes: readonly SavedSearchRecipe[],
  options: {
    concurrency?: number;
    signal: AbortSignal;
    onProgress?: (progress: WatchlistBatchProgress) => void;
    onRecipeResult?: (result: WatchlistRecipeCheckResult) => void;
    checkRecipe?: (
      recipe: SavedSearchRecipe,
      signal: AbortSignal
    ) => Promise<{ unseenCount: number; totalCount: number }>;
  }
): Promise<WatchlistRecipeCheckResult[]> {
  const {
    concurrency = MAX_WATCHLIST_CONCURRENCY,
    signal,
    onProgress,
    onRecipeResult,
    checkRecipe = checkSingleSavedSearch,
  } = options;

  const total = recipes.length;
  if (total === 0) return [];

  const results: WatchlistRecipeCheckResult[] = [];
  let cursor = 0;
  let completed = 0;
  const workerCount = Math.max(1, Math.min(concurrency, total));

  onProgress?.({ completed: 0, total });

  const worker = async () => {
    while (!signal.aborted) {
      const idx = cursor;
      if (idx >= total) break;
      cursor += 1;
      const recipe = recipes[idx]!;
      try {
        const outcome = await checkRecipe(recipe, signal);
        if (signal.aborted) break;
        const entry: WatchlistRecipeCheckResult = {
          recipeId: recipe.id,
          status: "ok",
          unseenCount: outcome.unseenCount,
          totalCount: outcome.totalCount,
        };
        results.push(entry);
        onRecipeResult?.(entry);
      } catch (err) {
        if (
          signal.aborted ||
          (err instanceof Error && err.name === "AbortError")
        ) {
          break;
        }
        const entry: WatchlistRecipeCheckResult = {
          recipeId: recipe.id,
          status: "error",
          error:
            err instanceof Error ? err.message : "Failed to check saved search",
        };
        results.push(entry);
        onRecipeResult?.(entry);
      } finally {
        if (!signal.aborted) {
          completed += 1;
          onProgress?.({ completed, total });
        }
      }
    }
  };

  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}
