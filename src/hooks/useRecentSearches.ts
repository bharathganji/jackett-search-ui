import { useCallback, useMemo } from "react";

import { usePersistentState } from "./usePersistentState";

export const MAX_RECENT_SEARCHES = 8;

export interface RecentSearchMeta {
  categories?: number[];
  indexers?: string[];
}

export interface RecentSearchEntry {
  query: string;
  categories?: number[];
  indexers?: string[];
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
    if (typeof record.query !== "string" || !record.query.trim()) {
      return null;
    }
    const entry: RecentSearchEntry = {
      query: record.query.trim(),
    };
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
      const key = entry.query.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      normalized.push(entry);
      if (normalized.length >= MAX_RECENT_SEARCHES) break;
    }
    return normalized;
  }, [rawRecent]);

  // Backward-compatible string[] view
  const recentSearches = useMemo(
    () => recentEntries.map((entry) => entry.query),
    [recentEntries]
  );

  const addToRecentSearches = useCallback(
    (query: string, meta?: RecentSearchMeta) => {
      const trimmed = query.trim();
      if (!trimmed) return;

      setRawRecent((prev) => {
        const list = Array.isArray(prev) ? prev : [];
        const normalizedPrev = list
          .map(normalizeRecentItem)
          .filter((e): e is RecentSearchEntry => e !== null);

        const filtered = normalizedPrev.filter(
          (e) => e.query.toLowerCase() !== trimmed.toLowerCase()
        );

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

        // Preserve plain string when no metadata is attached so legacy consumers remain happy
        const storedItem: StoredRecentItem =
          nextEntry.categories || nextEntry.indexers ? nextEntry : trimmed;

        return [storedItem, ...filtered].slice(0, MAX_RECENT_SEARCHES);
      });
    },
    [setRawRecent]
  );

  const removeFromRecentSearches = useCallback(
    (query: string) => {
      const lower = query.toLowerCase();
      setRawRecent((prev) => {
        if (!Array.isArray(prev)) return [];
        return prev.filter((item) => {
          const entry = normalizeRecentItem(item);
          return entry !== null && entry.query.toLowerCase() !== lower;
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
