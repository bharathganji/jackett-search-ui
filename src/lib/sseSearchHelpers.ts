import { normalizeStructuredSearchParams } from "@/lib/structuredSearch";

import type { IndexerSelectionState } from "../types/indexer";
import type {
  IndexerSearchStatus,
  JackettSearchResult,
  SearchCompleteSummary,
  SearchMode,
  StructuredSearchParams,
} from "../types/search";
import { getResultMirrors } from "./mirrorGrouping";

export function parseIndexerErrorPayload(rawData: string): {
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

export function extractFailedEntries(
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

export function buildSearchCacheKey(
  trimmedQuery: string,
  selection: IndexerSelectionState,
  categories?: number[],
  structured?: Partial<StructuredSearchParams> | null,
  searchMode?: SearchMode | null
): {
  cacheKey: string;
  useSelected: boolean;
  sortedCategories: number[];
} {
  const useSelected =
    selection.searchMode === "selected" &&
    selection.selectedIndexers.length > 0;
  const mode = useSelected ? "selected" : "all";
  const normalizedQuery = trimmedQuery.toLowerCase();
  const sortedIndexers = useSelected
    ? [...selection.selectedIndexers].sort()
    : [];
  const sortedCategories = categories
    ? Array.from(new Set(categories)).sort((a, b) => a - b)
    : [];
  const normStructured = normalizeStructuredSearchParams(structured);
  const hasStructured =
    normStructured.searchType !== "search" ||
    Boolean(
      normStructured.imdbId ||
      normStructured.tmdbId ||
      normStructured.tvdbId ||
      normStructured.season ||
      normStructured.ep ||
      normStructured.year ||
      normStructured.artist ||
      normStructured.album ||
      normStructured.author ||
      normStructured.title
    );
  const cacheTuple: unknown[] = [
    mode,
    normalizedQuery,
    sortedIndexers,
    sortedCategories,
  ];
  if (hasStructured) {
    cacheTuple.push([
      normStructured.searchType,
      normStructured.imdbId,
      normStructured.tmdbId,
      normStructured.tvdbId,
      normStructured.season,
      normStructured.ep,
      normStructured.year,
      normStructured.artist ?? "",
      normStructured.album ?? "",
      normStructured.author ?? "",
      normStructured.title ?? "",
    ]);
  }
  if (searchMode === "browse") {
    cacheTuple.push("browse");
  }
  const cacheKey = JSON.stringify(cacheTuple);
  return { cacheKey, useSelected, sortedCategories };
}

export function buildSearchStreamRequest({
  baseUrl,
  query,
  targetMode,
  targetIndexers,
  categories = [],
  force = false,
  structured,
  mode,
}: {
  baseUrl: string;
  query: string;
  targetMode: "all" | "selected";
  targetIndexers: string[];
  categories?: number[];
  force?: boolean;
  structured?: Partial<StructuredSearchParams> | null;
  mode?: SearchMode | null;
}): {
  url: string;
  method: "GET" | "POST";
  body: unknown;
} {
  const params = new URLSearchParams();
  if (query) {
    params.set("query", query);
  }
  if (categories.length > 0) {
    params.set("categories", categories.join(","));
  }
  if (mode === "browse") {
    params.set("mode", "browse");
  }
  if (force) {
    params.set("force", "true");
  }

  const normStructured = normalizeStructuredSearchParams(structured);
  if (normStructured.searchType !== "search") {
    params.set("search_type", normStructured.searchType);
  }
  if (normStructured.imdbId) {
    params.set("imdb_id", normStructured.imdbId);
  }
  if (normStructured.tmdbId) {
    params.set("tmdb_id", normStructured.tmdbId);
  }
  if (normStructured.tvdbId) {
    params.set("tvdb_id", normStructured.tvdbId);
  }
  if (normStructured.season) {
    params.set("season", normStructured.season);
  }
  if (normStructured.ep) {
    params.set("ep", normStructured.ep);
  }
  if (normStructured.year) {
    params.set("year", normStructured.year);
  }
  if (normStructured.artist) {
    params.set("artist", normStructured.artist);
  }
  if (normStructured.album) {
    params.set("album", normStructured.album);
  }
  if (normStructured.author) {
    params.set("author", normStructured.author);
  }
  if (normStructured.title) {
    params.set("title", normStructured.title);
  }

  const isSingleIndexer =
    targetMode === "selected" && targetIndexers.length === 1;
  if (!isSingleIndexer) {
    params.set("include_mirrors", "true");
  }

  let url = `${baseUrl}/search?${params.toString()}`;
  let method: "GET" | "POST" = "GET";
  let body: unknown = undefined;

  if (targetMode === "selected" && targetIndexers.length > 0) {
    if (isSingleIndexer) {
      const singleId = targetIndexers[0]!;
      url = `${baseUrl}/search/${encodeURIComponent(singleId)}?${params.toString()}`;
    } else {
      url = `${baseUrl}/search/multiple?${params.toString()}`;
      method = "POST";
      body = { indexer_ids: targetIndexers };
    }
  }

  return { url, method, body };
}

export function buildCachedIndexerStatuses(
  cachedResults: JackettSearchResult[]
): {
  statuses: Record<string, IndexerSearchStatus>;
  counts: Map<string, number>;
} {
  const statuses: Record<string, IndexerSearchStatus> = {};
  const counts = new Map<string, number>();
  for (const item of cachedResults) {
    for (const mirror of getResultMirrors(item)) {
      const count = (counts.get(mirror.IndexerId) ?? 0) + 1;
      counts.set(mirror.IndexerId, count);
      statuses[mirror.IndexerId] = {
        indexerId: mirror.IndexerId,
        status: "complete",
        resultCount: count,
      };
    }
  }
  return { statuses, counts };
}
