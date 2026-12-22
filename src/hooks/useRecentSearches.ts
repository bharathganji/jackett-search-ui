import { useCallback, useMemo } from "react";

import {
  hasStructuredMediaId,
  normalizeStructuredSearchParams,
} from "@/lib/structuredSearch";
import {
  buildRecentEntryKey,
  formatRecentEntryLabel,
  hasActiveStructuredParams,
} from "@/lib/structuredSearchDisplay";
import type { StructuredSearchParams } from "@/types/search";

import { usePersistentState } from "./usePersistentState";

const MAX_RECENT_SEARCHES = 8;

export interface RecentSearchMeta {
  categories?: number[];
  indexers?: string[];
  structured?: StructuredSearchParams;
}

export interface RecentSearchEntry {
  query: string;
  categories?: number[];
  indexers?: string[];
  structured?: StructuredSearchParams;
  timestamp?: number;
}

type StoredRecentItem = string | RecentSearchEntry;

function normalizeRecentItem(item: unknown): RecentSearchEntry | null {
  if (typeof item === "string") {
    const trimmed = item.trim();
    return trimmed ? { query: trimmed } : null;
  }
  if (item && typeof item === "object") {
    const record = item as Record<string, unknown>;
    const rawQuery =
      typeof record.query === "string" ? record.query.trim() : "";

    let normalizedStructured: StructuredSearchParams | undefined;
    if (record.structured && typeof record.structured === "object") {
      const candidate = normalizeStructuredSearchParams(
        record.structured as Partial<StructuredSearchParams>
      );
      if (hasActiveStructuredParams(candidate)) {
        normalizedStructured = candidate;
      }
    }

    if (!rawQuery && !hasStructuredMediaId(normalizedStructured)) {
      return null;
    }

    const entry: RecentSearchEntry = {
      query: rawQuery,
    };
    if (normalizedStructured) {
      entry.structured = normalizedStructured;
    }
    if (Array.isArray(record.categories)) {
      const validCats = record.categories.filter(
        (c): c is number =>
          typeof c === "number" && Number.isInteger(c) && c > 0
      );
      if (validCats.length > 0) entry.categories = validCats;
    }
    if (Array.isArray(record.indexers)) {
      const validIndexers = record.indexers.filter(
        (id): id is string => typeof id === "string" && id.trim().length > 0
      );
      if (validIndexers.length > 0) entry.indexers = validIndexers;
    }
    if (
      typeof record.timestamp === "number" &&
      Number.isFinite(record.timestamp)
    ) {
      entry.timestamp = record.timestamp;
    }
    return entry;
  }
  return null;
}

export function useRecentSearches() {
  const [rawRecent, setRawRecent] = usePersistentState<StoredRecentItem[]>(
    "jackett-recent-searches",
    [],
    localStorage
  );

  const recentEntries = useMemo<RecentSearchEntry[]>(() => {
    if (!Array.isArray(rawRecent)) return [];
    const seen = new Set<string>();
    const normalized: RecentSearchEntry[] = [];
    for (const item of rawRecent) {
      const entry = normalizeRecentItem(item);
      if (!entry) continue;
      const key = buildRecentEntryKey(entry);
      if (seen.has(key)) continue;
      seen.add(key);
      normalized.push(entry);
      if (normalized.length >= MAX_RECENT_SEARCHES) break;
    }
    return normalized;
  }, [rawRecent]);

  // Backward-compatible string[] view
  const recentSearches = useMemo(
    () => recentEntries.map((entry) => formatRecentEntryLabel(entry)),
    [recentEntries]
  );

  const addToRecentSearches = useCallback(
    (query: string, meta?: RecentSearchMeta) => {
      const trimmed = query.trim();
      const normalizedStructured = meta?.structured
        ? normalizeStructuredSearchParams(meta.structured)
        : undefined;
      const activeStructured =
        normalizedStructured && hasActiveStructuredParams(normalizedStructured)
          ? normalizedStructured
          : undefined;

      if (!trimmed && !hasStructuredMediaId(activeStructured)) return;

      setRawRecent((prev) => {
        const list = Array.isArray(prev) ? prev : [];
        const normalizedPrev = list
          .map(normalizeRecentItem)
          .filter((e): e is RecentSearchEntry => e !== null);

        const nextEntry: RecentSearchEntry = {
          query: trimmed,
          timestamp: Date.now(),
        };
        if (meta?.categories && meta.categories.length > 0) {
          nextEntry.categories = [...meta.categories];
        }
        if (meta?.indexers && meta.indexers.length > 0) {
          nextEntry.indexers = [...meta.indexers];
        }
        if (activeStructured) {
          nextEntry.structured = activeStructured;
        }

        const nextKey = buildRecentEntryKey(nextEntry);
        const filtered = normalizedPrev.filter(
          (e) => buildRecentEntryKey(e) !== nextKey
        );

        // Preserve plain string when no metadata is attached so legacy consumers remain happy
        const storedItem: StoredRecentItem =
          nextEntry.categories || nextEntry.indexers || nextEntry.structured
            ? nextEntry
            : trimmed;

        return [storedItem, ...filtered].slice(0, MAX_RECENT_SEARCHES);
      });
    },
    [setRawRecent]
  );

  const removeFromRecentSearches = useCallback(
    (target: string | RecentSearchEntry) => {
      setRawRecent((prev) => {
        if (!Array.isArray(prev)) return [];
        if (typeof target === "string") {
          const lower = target.toLowerCase();
          return prev.filter((item) => {
            const entry = normalizeRecentItem(item);
            if (!entry) return false;
            return (
              buildRecentEntryKey(entry) !== target &&
              entry.query.toLowerCase() !== lower &&
              formatRecentEntryLabel(entry).toLowerCase() !== lower
            );
          });
        }
        const targetKey = buildRecentEntryKey(target);
        return prev.filter((item) => {
          const entry = normalizeRecentItem(item);
          return entry !== null && buildRecentEntryKey(entry) !== targetKey;
        });
      });
    },
    [setRawRecent]
  );

  const clearRecentSearches = useCallback(() => {
    setRawRecent([]);
  }, [setRawRecent]);

  return {
    recentSearches,
    recentEntries,
    addToRecentSearches,
    removeFromRecentSearches,
    clearRecentSearches,
  };
}
