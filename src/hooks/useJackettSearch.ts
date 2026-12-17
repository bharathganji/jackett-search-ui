import { useCallback, useEffect, useRef, useState } from "react";

import { toast } from "sonner";

import type { SearchFormHandle } from "@/components/SearchForm";
import type { JackettSearchResult } from "@/types/search";

import type { IndexerSelectionState } from "../types/indexer";
import { useAnnouncer } from "./useAnnouncer";
import { useIndexers } from "./useIndexers";
import { useLocalStorage } from "./usePersistentState";
import { useRecentSearches } from "./useRecentSearches";
import { useResultBatching } from "./useResultBatching";
import { useSearch } from "./useSearch";
import { useSearchCache } from "./useSearchCache";

export function shouldFocusSearchOnKeyDown(event: KeyboardEvent): boolean {
  if (event.isComposing) {
    return false;
  }

  const target = event.target;
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  ) {
    return false;
  }

  return (
    (event.ctrlKey || event.metaKey) &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === "k"
  );
}

export const useJackettSearch = () => {
  const [results, setResults] = useState<JackettSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const { getCachedResults, setCachedResults, clearCache } = useSearchCache();
  const { addToRecentSearches } = useRecentSearches();
  const { announcePolite } = useAnnouncer();

  const {
    indexers,
    loading: indexersLoading,
    error: indexersError,
    refetch: rawRefetchIndexers,
  } = useIndexers();

  const refetchIndexers = useCallback(
    (refresh?: boolean) => {
      clearCache();
      return rawRefetchIndexers(refresh);
    },
    [clearCache, rawRefetchIndexers]
  );

  const [indexerSelection, setIndexerSelection] =
    useLocalStorage<IndexerSelectionState>("jackett-indexer-selection", {
      selectedIndexers: [],
      searchMode: "all",
    });

  const [selectedIndexerFilters, setSelectedIndexerFilters] = useState<
    string[]
  >([]);

  const [activeSearchQuery, setActiveSearchQuery] = useState("");
  const searchFormRef = useRef<SearchFormHandle | null>(null);

  const handleIndexerFilterToggle = useCallback((indexerId: string) => {
    setSelectedIndexerFilters((prev) =>
      prev.includes(indexerId)
        ? prev.filter((id) => id !== indexerId)
        : [...prev, indexerId]
    );
  }, []);

  const handleClearIndexerFilters = useCallback(() => {
    setSelectedIndexerFilters([]);
  }, []);

  const { addResultToBatch, processBatch, cleanupBatches } = useResultBatching({
    setResults,
  });

  const {
    fetchDataJackett,
    retryFailedIndexers,
    cancelSearch,
    cleanupSearch,
    indexerStatuses,
  } = useSearch({
    indexerSelection,
    indexers,
    setResults,
    setLoading,
    setError,
    setInfo,
    getCachedResults,
    setCachedResults,
    processBatch,
    addResultToBatch,
    cleanupBatches,
  });

  // Reconcile persisted localStorage indexer selections against live /indexers list
  useEffect(() => {
    if (indexers.length === 0) return;

    const liveIds = new Set(indexers.map((idx) => idx.id));

    if (indexerSelection.selectedIndexers.length === 0) {
      if (indexerSelection.searchMode === "selected") {
        setIndexerSelection({ selectedIndexers: [], searchMode: "all" });
      }
      return;
    }

    const validIds = indexerSelection.selectedIndexers.filter((id) =>
      liveIds.has(id)
    );
    const removedIds = indexerSelection.selectedIndexers.filter(
      (id) => !liveIds.has(id)
    );

    if (removedIds.length === 0) {
      return;
    }

    const removedNotice = `Removed unavailable indexer${removedIds.length > 1 ? "s" : ""} from selection: ${removedIds.join(", ")}`;
    setIndexerSelection({
      selectedIndexers: validIds,
      searchMode: validIds.length === 0 ? "all" : indexerSelection.searchMode,
    });
    setInfo(removedNotice);
    announcePolite(removedNotice);
  }, [announcePolite, indexers, indexerSelection, setIndexerSelection]);

  const fetchDataJackettWrapper = useCallback(
    (queryOverride?: string) => {
      const query =
        typeof queryOverride === "string" ? queryOverride : activeSearchQuery;
      const trimmed = query.trim();
      if (!trimmed) return;

      addToRecentSearches(trimmed);
      setActiveSearchQuery(trimmed);
      setHasSearched(true);
      setSelectedIndexerFilters([]);
      fetchDataJackett(trimmed);
    },
    [activeSearchQuery, addToRecentSearches, fetchDataJackett]
  );

  const handleRetryFailedIndexers = useCallback(
    (failedIds: string[]) => {
      if (!activeSearchQuery.trim() || failedIds.length === 0) return;
      retryFailedIndexers(activeSearchQuery, failedIds);
    },
    [activeSearchQuery, retryFailedIndexers]
  );

  const handleCopy = useCallback(
    (type: "magnet" | "source", content: string) => {
      navigator.clipboard.writeText(content).then(
        () => {
          toast.success(`Copied ${type} link to clipboard`);
        },
        () => {
          toast.error(`Failed to copy ${type} link to clipboard`);
        }
      );
    },
    []
  );

  // Only clean up the active search stream and batches on component unmount
  useEffect(() => {
    return () => {
      cleanupSearch();
    };
  }, [cleanupSearch]);

  // Focus search input on initial mount
  useEffect(() => {
    searchFormRef.current?.focus();
  }, []);

  // Global Ctrl+K / Cmd+K keyboard shortcut to focus search input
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

  return {
    results,
    loading,
    error,
    info,
    hasSearched,
    activeSearchQuery,
    indexerSelection,
    setIndexerSelection,
    indexers,
    indexersLoading,
    indexersError,
    refetchIndexers,
    indexerStatuses,
    selectedIndexerFilters,
    handleIndexerFilterToggle,
    handleClearIndexerFilters,
    fetchDataJackettWrapper,
    handleRetryFailedIndexers,
    cancelSearch,
    handleCopy,
    searchFormRef,
  };
};
