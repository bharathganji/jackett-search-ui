import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import { getResultKey } from "@/lib/resultNormalizer";
import type { JackettSearchResult } from "@/types/search";

interface UseSavedSearchWatchlistOptions {
  savedSearches: SavedSearchRecipe[];
  results: JackettSearchResult[];
  loading: boolean;
  hasSearched: boolean;
  recordSavedSearchRun: (id: string, resultKeys: string[]) => void;
  notifyInfo: (message: string) => void;
}

export function useSavedSearchWatchlist({
  savedSearches,
  results,
  loading,
  hasSearched,
  recordSavedSearchRun,
  notifyInfo,
}: UseSavedSearchWatchlistOptions) {
  const [activeSavedSearchId, setActiveSavedSearchId] = useState<string | null>(
    null
  );
  const recordedBaselineForRef = useRef<string | null>(null);

  const activeSavedSearch = useMemo(
    () =>
      activeSavedSearchId
        ? (savedSearches.find((r) => r.id === activeSavedSearchId) ?? null)
        : null,
    [activeSavedSearchId, savedSearches]
  );

  const existingSavedCollections = useMemo(() => {
    const names = new Set<string>();
    for (const r of savedSearches) {
      if (r.collection) names.add(r.collection);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [savedSearches]);

  const hasSavedSearchBaseline = Boolean(
    activeSavedSearch && activeSavedSearch.lastSeenKeys !== undefined
  );

  // Record initial baseline automatically on first run of a recipe that has no prior snapshot
  useEffect(() => {
    if (!activeSavedSearch || loading || !hasSearched || results.length === 0) {
      return;
    }
    if (activeSavedSearch.lastSeenKeys !== undefined) {
      return;
    }
    if (recordedBaselineForRef.current === activeSavedSearch.id) {
      return;
    }
    recordedBaselineForRef.current = activeSavedSearch.id;
    recordSavedSearchRun(
      activeSavedSearch.id,
      results.map((r) => getResultKey(r))
    );
  }, [activeSavedSearch, hasSearched, loading, recordSavedSearchRun, results]);

  const unseenKeys = useMemo<ReadonlySet<string> | undefined>(() => {
    if (!activeSavedSearch || activeSavedSearch.lastSeenKeys === undefined) {
      return undefined;
    }
    const seen = new Set(activeSavedSearch.lastSeenKeys);
    const unseen = new Set<string>();
    for (const r of results) {
      const key = getResultKey(r);
      if (!seen.has(key)) {
        unseen.add(key);
      }
    }
    return unseen;
  }, [activeSavedSearch, results]);

  const activateSavedSearch = useCallback((id: string) => {
    recordedBaselineForRef.current = null;
    setActiveSavedSearchId(id);
  }, []);

  const clearActiveSavedSearch = useCallback(() => {
    recordedBaselineForRef.current = null;
    setActiveSavedSearchId(null);
  }, []);

  const handleMarkSavedSearchSeen = useCallback(() => {
    if (!activeSavedSearch) return;
    recordSavedSearchRun(
      activeSavedSearch.id,
      results.map((r) => getResultKey(r))
    );
    notifyInfo(`Marked "${activeSavedSearch.name}" results as seen`);
  }, [activeSavedSearch, notifyInfo, recordSavedSearchRun, results]);

  return {
    activeSavedSearchId,
    activeSavedSearch,
    existingSavedCollections,
    hasSavedSearchBaseline,
    unseenKeys,
    activateSavedSearch,
    clearActiveSavedSearch,
    handleMarkSavedSearchSeen,
  };
}
