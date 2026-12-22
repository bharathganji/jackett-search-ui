import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import { getResultKey } from "@/lib/resultNormalizer";
import type { IndexerSearchStatus, JackettSearchResult } from "@/types/search";

const EMPTY_INDEXER_STATUSES: Record<string, IndexerSearchStatus> = {};

interface UseSavedSearchWatchlistOptions {
  savedSearches: SavedSearchRecipe[];
  results: JackettSearchResult[];
  loading: boolean;
  hasSearched: boolean;
  error?: string | null | undefined;
  indexerStatuses?: Record<string, IndexerSearchStatus> | undefined;
  recordSavedSearchRun: (id: string, resultKeys: string[]) => void;
  notifyInfo: (message: string) => void;
}

export function useSavedSearchWatchlist({
  savedSearches,
  results,
  loading,
  hasSearched,
  error = null,
  indexerStatuses = EMPTY_INDEXER_STATUSES,
  recordSavedSearchRun,
  notifyInfo,
}: UseSavedSearchWatchlistOptions) {
  const [activeSavedSearchId, setActiveSavedSearchId] = useState<string | null>(
    null
  );
  const recordedBaselineForRef = useRef<string | null>(null);
  const degradedNoticeForRef = useRef<string | null>(null);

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

  const isRunHealthy = useMemo(() => {
    if (loading || !hasSearched || error) return false;
    for (const entry of Object.values(indexerStatuses)) {
      if (
        entry.status === "pending" ||
        entry.status === "failed" ||
        entry.status === "cancelled"
      ) {
        return false;
      }
    }
    return true;
  }, [error, hasSearched, indexerStatuses, loading]);

  // Record initial baseline automatically on first healthy run of a recipe that has no prior snapshot
  useEffect(() => {
    if (!activeSavedSearch || loading || !hasSearched) {
      return;
    }
    if (activeSavedSearch.lastSeenKeys !== undefined) {
      return;
    }
    if (!isRunHealthy) {
      if (degradedNoticeForRef.current !== activeSavedSearch.id) {
        degradedNoticeForRef.current = activeSavedSearch.id;
        notifyInfo(
          `Baseline not recorded for "${activeSavedSearch.name}" because some indexers did not finish cleanly. Retry failed indexers to save a baseline.`
        );
      }
      return;
    }
    if (results.length === 0) {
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
  }, [
    activeSavedSearch,
    hasSearched,
    isRunHealthy,
    loading,
    notifyInfo,
    recordSavedSearchRun,
    results,
  ]);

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
    degradedNoticeForRef.current = null;
    setActiveSavedSearchId(id);
  }, []);

  const clearActiveSavedSearch = useCallback(() => {
    recordedBaselineForRef.current = null;
    degradedNoticeForRef.current = null;
    setActiveSavedSearchId(null);
  }, []);

  const handleMarkSavedSearchSeen = useCallback(() => {
    if (!activeSavedSearch || !isRunHealthy) return;
    recordSavedSearchRun(
      activeSavedSearch.id,
      results.map((r) => getResultKey(r))
    );
    notifyInfo(`Marked "${activeSavedSearch.name}" results as seen`);
  }, [
    activeSavedSearch,
    isRunHealthy,
    notifyInfo,
    recordSavedSearchRun,
    results,
  ]);

  return {
    activeSavedSearchId,
    activeSavedSearch,
    existingSavedCollections,
    hasSavedSearchBaseline,
    canMarkSavedSearchSeen: isRunHealthy,
    unseenKeys,
    activateSavedSearch,
    clearActiveSavedSearch,
    handleMarkSavedSearchSeen,
  };
}
