import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { SearchFormHandle } from "@/components/SearchForm";
import { getPrimaryMagnetUri } from "@/lib/resultNormalizer";
import { toast } from "@/lib/toast";
import {
  DEFAULT_FACET_FILTERS,
  type JackettSearchResult,
  type StructuredFacetFilters,
} from "@/types/search";

import type { IndexerSelectionState } from "../types/indexer";
import { useAnnouncer } from "./useAnnouncer";
import { useDownloadClients } from "./useDownloadClients";
import { useIndexerProfiles } from "./useIndexerProfiles";
import { useIndexers } from "./useIndexers";
import { useLocalStorage } from "./usePersistentState";
import { useRecentSearches } from "./useRecentSearches";
import { useResultBatching } from "./useResultBatching";
import { useSavedSearches } from "./useSavedSearches";
import { useSavedTorrents } from "./useSavedTorrents";
import { useSearch } from "./useSearch";
import { useSearchCache } from "./useSearchCache";
import {
  DEFAULT_SORT_DIR,
  DEFAULT_SORT_FIELD,
  type SortDirection,
  type SortField,
  type UrlSearchState,
  parseUrlSearchState,
  useUrlSearchState,
} from "./useUrlSearchState";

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
  const initialUrlState = useMemo<UrlSearchState>(
    () =>
      typeof window !== "undefined"
        ? parseUrlSearchState(window.location.search)
        : parseUrlSearchState(""),
    []
  );

  const [results, setResults] = useState<JackettSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(
    Boolean(initialUrlState.q.trim())
  );

  const { getCachedResults, setCachedResults, clearCache } = useSearchCache();
  const { addToRecentSearches } = useRecentSearches();
  const { announcePolite } = useAnnouncer();
  const savedTorrentsState = useSavedTorrents();
  const indexerProfilesState = useIndexerProfiles();
  const savedSearchesState = useSavedSearches();
  const downloadClientsState = useDownloadClients();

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

  const [persistedIndexerSelection, setPersistedIndexerSelection] =
    useLocalStorage<IndexerSelectionState>("jackett-indexer-selection", {
      selectedIndexers: [],
      searchMode: "all",
    });

  // When a shared URL specifies `indexers=...`, use it as a transient override
  // without overwriting the user's saved localStorage preferences until they change the selector.
  const [urlIndexerOverride, setUrlIndexerOverride] =
    useState<IndexerSelectionState | null>(() =>
      initialUrlState.indexers.length > 0
        ? {
            selectedIndexers: initialUrlState.indexers,
            searchMode: "selected",
          }
        : null
    );

  const indexerSelection = urlIndexerOverride ?? persistedIndexerSelection;

  const setIndexerSelection = useCallback(
    (next: IndexerSelectionState) => {
      setUrlIndexerOverride(null);
      setPersistedIndexerSelection(next);
    },
    [setPersistedIndexerSelection]
  );

  const [selectedCategories, setSelectedCategories] = useState<number[]>(
    initialUrlState.categories
  );
  const [selectedIndexerFilters, setSelectedIndexerFilters] = useState<
    string[]
  >(initialUrlState.fi);
  const [filterInput, setFilterInputState] = useState<string>(
    initialUrlState.f
  );
  const [sortField, setSortFieldState] = useState<SortField>(
    initialUrlState.sort
  );
  const [sortDirection, setSortDirectionState] = useState<SortDirection>(
    initialUrlState.dir
  );
  const [facetFilters, setFacetFiltersState] = useState<StructuredFacetFilters>(
    initialUrlState.facets
  );
  const [activeSearchQuery, setActiveSearchQuery] = useState(initialUrlState.q);

  const searchFormRef = useRef<SearchFormHandle | null>(null);

  // Keep latest state in a ref for clean URL serialization & event callbacks
  const stateRef = useRef({
    activeSearchQuery,
    indexerSelection,
    selectedCategories,
    selectedIndexerFilters,
    filterInput,
    sortField,
    sortDirection,
    facetFilters,
  });
  stateRef.current = {
    activeSearchQuery,
    indexerSelection,
    selectedCategories,
    selectedIndexerFilters,
    filterInput,
    sortField,
    sortDirection,
    facetFilters,
  };

  const {
    addResultToBatch,
    processBatch,
    cleanupBatches,
    getGroupedResults,
    seedGroupedResults,
  } = useResultBatching({
    setResults,
  });

  const {
    fetchDataJackett,
    retryFailedIndexers,
    cancelSearch,
    resetSearch,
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
    getGroupedResults,
    seedGroupedResults,
  });

  const buildUrlState = useCallback(
    (overrides?: Partial<UrlSearchState>): UrlSearchState => {
      const s = stateRef.current;
      const targetIndexers =
        s.indexerSelection.searchMode === "selected"
          ? s.indexerSelection.selectedIndexers
          : [];
      return {
        q: overrides?.q ?? s.activeSearchQuery,
        indexers: overrides?.indexers ?? targetIndexers,
        categories: overrides?.categories ?? s.selectedCategories,
        fi: overrides?.fi ?? s.selectedIndexerFilters,
        f: overrides?.f ?? s.filterInput,
        sort: overrides?.sort ?? s.sortField,
        dir: overrides?.dir ?? s.sortDirection,
        facets: overrides?.facets ?? s.facetFilters,
      };
    },
    []
  );

  const handlePopState = useCallback(
    (restored: UrlSearchState) => {
      resetSearch();
      setActiveSearchQuery(restored.q);
      searchFormRef.current?.setQuery(restored.q);
      setSelectedCategories(restored.categories);
      setSelectedIndexerFilters(restored.fi);
      setFilterInputState(restored.f);
      setSortFieldState(restored.sort);
      setSortDirectionState(restored.dir);
      setFacetFiltersState(restored.facets);

      const overrideSel: IndexerSelectionState | null =
        restored.indexers.length > 0
          ? { selectedIndexers: restored.indexers, searchMode: "selected" }
          : null;
      setUrlIndexerOverride(overrideSel);

      if (restored.q.trim()) {
        setHasSearched(true);
        fetchDataJackett(restored.q, {
          categories: restored.categories,
          indexerSelectionOverride: overrideSel ?? {
            selectedIndexers: [],
            searchMode: "all",
          },
        });
      } else {
        setHasSearched(false);
        setResults([]);
        setError(null);
        setInfo(null);
      }
    },
    [fetchDataJackett, resetSearch]
  );

  const { writeUrlState } = useUrlSearchState({ onPopState: handlePopState });

  // Trigger initial search on mount when URL has a non-empty `q` parameter
  const initialMountRanRef = useRef(false);
  useEffect(() => {
    if (initialMountRanRef.current) return;
    initialMountRanRef.current = true;
    if (initialUrlState.q.trim()) {
      addToRecentSearches(initialUrlState.q.trim());
      fetchDataJackett(initialUrlState.q.trim(), {
        categories: initialUrlState.categories,
        indexerSelectionOverride:
          initialUrlState.indexers.length > 0
            ? {
                selectedIndexers: initialUrlState.indexers,
                searchMode: "selected",
              }
            : persistedIndexerSelection,
      });
    }
  }, [
    addToRecentSearches,
    fetchDataJackett,
    initialUrlState,
    persistedIndexerSelection,
  ]);

  // Reconcile persisted localStorage indexer selections (and URL overrides) against live /indexers list
  useEffect(() => {
    if (indexers.length === 0) return;

    const liveIds = new Set(indexers.map((idx) => idx.id));

    // Reconcile URL indexer filters (`fi`)
    if (selectedIndexerFilters.length > 0) {
      const validFi = selectedIndexerFilters.filter((id) => liveIds.has(id));
      if (validFi.length !== selectedIndexerFilters.length) {
        setSelectedIndexerFilters(validFi);
      }
    }

    // Reconcile URL target indexer override if present
    if (urlIndexerOverride) {
      const validOverrideIds = urlIndexerOverride.selectedIndexers.filter(
        (id) => liveIds.has(id)
      );
      if (
        validOverrideIds.length !== urlIndexerOverride.selectedIndexers.length
      ) {
        setUrlIndexerOverride(
          validOverrideIds.length > 0
            ? { selectedIndexers: validOverrideIds, searchMode: "selected" }
            : null
        );
      }
      return;
    }

    if (persistedIndexerSelection.selectedIndexers.length === 0) {
      if (persistedIndexerSelection.searchMode === "selected") {
        setPersistedIndexerSelection({
          selectedIndexers: [],
          searchMode: "all",
        });
      }
      return;
    }

    const validIds = persistedIndexerSelection.selectedIndexers.filter((id) =>
      liveIds.has(id)
    );
    const removedIds = persistedIndexerSelection.selectedIndexers.filter(
      (id) => !liveIds.has(id)
    );

    if (removedIds.length === 0) {
      return;
    }

    const removedNotice = `Removed unavailable indexer${removedIds.length > 1 ? "s" : ""} from selection: ${removedIds.join(", ")}`;
    setPersistedIndexerSelection({
      selectedIndexers: validIds,
      searchMode:
        validIds.length === 0 ? "all" : persistedIndexerSelection.searchMode,
    });
    setInfo(removedNotice);
    announcePolite(removedNotice);
  }, [
    announcePolite,
    indexers,
    persistedIndexerSelection,
    selectedIndexerFilters,
    setPersistedIndexerSelection,
    urlIndexerOverride,
  ]);

  const handleIndexerFilterToggle = useCallback(
    (indexerId: string) => {
      const prev = stateRef.current.selectedIndexerFilters;
      const next = prev.includes(indexerId)
        ? prev.filter((id) => id !== indexerId)
        : [...prev, indexerId];
      setSelectedIndexerFilters(next);
      writeUrlState(buildUrlState({ fi: next }), "replace");
    },
    [buildUrlState, writeUrlState]
  );

  const handleClearIndexerFilters = useCallback(() => {
    setSelectedIndexerFilters([]);
    writeUrlState(buildUrlState({ fi: [] }), "replace");
  }, [buildUrlState, writeUrlState]);

  const setFilterInput = useCallback(
    (next: string) => {
      setFilterInputState(next);
      writeUrlState(buildUrlState({ f: next }), "replace", 300);
    },
    [buildUrlState, writeUrlState]
  );

  const handleSortChange = useCallback(
    (field: SortField, direction: SortDirection) => {
      setSortFieldState(field);
      setSortDirectionState(direction);
      writeUrlState(buildUrlState({ sort: field, dir: direction }), "replace");
    },
    [buildUrlState, writeUrlState]
  );

  const setFacetFilters = useCallback(
    (
      updater:
        | StructuredFacetFilters
        | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
    ) => {
      const prev = stateRef.current.facetFilters;
      const next = typeof updater === "function" ? updater(prev) : updater;
      setFacetFiltersState(next);
      writeUrlState(buildUrlState({ facets: next }), "replace");
    },
    [buildUrlState, writeUrlState]
  );

  const handleCategoriesChange = useCallback(
    (nextCategories: number[]) => {
      setSelectedCategories(nextCategories);
      if (stateRef.current.activeSearchQuery.trim()) {
        writeUrlState(buildUrlState({ categories: nextCategories }), "replace");
      }
    },
    [buildUrlState, writeUrlState]
  );

  const fetchDataJackettWrapper = useCallback(
    (
      queryOverride?: string,
      options?: {
        categoriesOverride?: number[];
        indexerSelectionOverride?: IndexerSelectionState;
      }
    ) => {
      const s = stateRef.current;
      const query =
        typeof queryOverride === "string" ? queryOverride : s.activeSearchQuery;
      const trimmed = query.trim();
      if (!trimmed) return;

      const effectiveCategories =
        options?.categoriesOverride ?? s.selectedCategories;
      const effectiveSelection =
        options?.indexerSelectionOverride ?? s.indexerSelection;

      const targetIndexers =
        effectiveSelection.searchMode === "selected"
          ? effectiveSelection.selectedIndexers
          : [];

      addToRecentSearches(trimmed, {
        ...(effectiveCategories.length > 0
          ? { categories: effectiveCategories }
          : {}),
        ...(targetIndexers.length > 0 ? { indexers: targetIndexers } : {}),
      });
      setActiveSearchQuery(trimmed);
      setHasSearched(true);
      setSelectedIndexerFilters([]);

      writeUrlState(
        buildUrlState({
          q: trimmed,
          indexers: targetIndexers,
          categories: effectiveCategories,
          fi: [],
        }),
        "push"
      );

      fetchDataJackett(trimmed, {
        categories: effectiveCategories,
        indexerSelectionOverride: effectiveSelection,
      });
    },
    [addToRecentSearches, buildUrlState, fetchDataJackett, writeUrlState]
  );

  const applySearchState = useCallback(
    (nextState: UrlSearchState) => {
      const trimmedQ = nextState.q.trim();
      if (!trimmedQ) return;

      const liveIds =
        indexers.length > 0 ? new Set(indexers.map((idx) => idx.id)) : null;
      const validTargetIndexers = liveIds
        ? nextState.indexers.filter((id) => liveIds.has(id))
        : nextState.indexers;
      const validFi = liveIds
        ? nextState.fi.filter((id) => liveIds.has(id))
        : nextState.fi;

      const nextSelection: IndexerSelectionState =
        validTargetIndexers.length > 0
          ? { selectedIndexers: validTargetIndexers, searchMode: "selected" }
          : { selectedIndexers: [], searchMode: "all" };

      const normalizedFacets: StructuredFacetFilters = {
        ...DEFAULT_FACET_FILTERS,
        ...nextState.facets,
      };

      setUrlIndexerOverride(null);
      setPersistedIndexerSelection(nextSelection);
      setActiveSearchQuery(trimmedQ);
      searchFormRef.current?.setQuery(trimmedQ);
      setSelectedCategories(nextState.categories);
      setSelectedIndexerFilters(validFi);
      setFilterInputState(nextState.f);
      setSortFieldState(nextState.sort);
      setSortDirectionState(nextState.dir);
      setFacetFiltersState(normalizedFacets);
      setHasSearched(true);

      addToRecentSearches(trimmedQ, {
        ...(nextState.categories.length > 0
          ? { categories: nextState.categories }
          : {}),
        ...(validTargetIndexers.length > 0
          ? { indexers: validTargetIndexers }
          : {}),
      });

      writeUrlState(
        {
          q: trimmedQ,
          indexers: validTargetIndexers,
          categories: nextState.categories,
          fi: validFi,
          f: nextState.f,
          sort: nextState.sort,
          dir: nextState.dir,
          facets: normalizedFacets,
        },
        "push"
      );

      fetchDataJackett(trimmedQ, {
        categories: nextState.categories,
        indexerSelectionOverride: nextSelection,
      });
    },
    [
      addToRecentSearches,
      fetchDataJackett,
      indexers,
      setPersistedIndexerSelection,
      writeUrlState,
    ]
  );

  const notifyInfo = useCallback(
    (message: string) => {
      setInfo(message);
      announcePolite(message);
    },
    [announcePolite]
  );

  const handleSearchAllIndexers = useCallback(() => {
    const nextSelection: IndexerSelectionState = {
      ...stateRef.current.indexerSelection,
      searchMode: "all",
    };
    setIndexerSelection(nextSelection);
    if (stateRef.current.activeSearchQuery.trim()) {
      fetchDataJackettWrapper(stateRef.current.activeSearchQuery, {
        indexerSelectionOverride: nextSelection,
      });
    }
  }, [fetchDataJackettWrapper, setIndexerSelection]);

  const handleClearSearch = useCallback(() => {
    resetSearch();
    setActiveSearchQuery("");
    searchFormRef.current?.setQuery("");
    setHasSearched(false);
    setResults([]);
    setError(null);
    setInfo(null);
    setUrlIndexerOverride(null);
    setSelectedCategories([]);
    setSelectedIndexerFilters([]);
    setFilterInputState("");
    setSortFieldState(DEFAULT_SORT_FIELD);
    setSortDirectionState(DEFAULT_SORT_DIR);
    setFacetFiltersState(DEFAULT_FACET_FILTERS);
    writeUrlState(
      {
        q: "",
        indexers: [],
        categories: [],
        fi: [],
        f: "",
        sort: DEFAULT_SORT_FIELD,
        dir: DEFAULT_SORT_DIR,
        facets: DEFAULT_FACET_FILTERS,
      },
      "push"
    );
    announcePolite("Returned to homepage");
    searchFormRef.current?.focus();
  }, [announcePolite, resetSearch, writeUrlState]);

  const handleRetryFailedIndexers = useCallback(
    (failedIds: string[]) => {
      if (!stateRef.current.activeSearchQuery.trim() || failedIds.length === 0)
        return;
      retryFailedIndexers(stateRef.current.activeSearchQuery, failedIds, {
        categories: stateRef.current.selectedCategories,
        force: true,
      });
    },
    [retryFailedIndexers]
  );

  const handleCopy = useCallback(
    (type: "magnet" | "source" | "infohash", content: string) => {
      navigator.clipboard.writeText(content).then(
        () => {
          const label = type === "infohash" ? "InfoHash" : `${type} link`;
          toast.success(`Copied ${label} to clipboard`);
        },
        () => {
          const label = type === "infohash" ? "InfoHash" : `${type} link`;
          toast.error(`Failed to copy ${label} to clipboard`);
        }
      );
    },
    []
  );

  const handleBulkCopyMagnets = useCallback((items: JackettSearchResult[]) => {
    const magnets: string[] = [];
    let skipped = 0;
    for (const item of items) {
      const magnet = getPrimaryMagnetUri(item);
      if (magnet) {
        magnets.push(magnet);
      } else {
        skipped++;
      }
    }

    if (magnets.length === 0) {
      toast.error("No magnet links available in selected items");
      return;
    }

    navigator.clipboard.writeText(magnets.join("\n")).then(
      () => {
        const skippedSuffix =
          skipped > 0
            ? ` (${skipped} non-magnet item${skipped === 1 ? "" : "s"} skipped)`
            : "";
        const msg = `Copied ${magnets.length} magnet link${magnets.length === 1 ? "" : "s"}${skippedSuffix}`;
        toast.success(msg);
      },
      () => {
        toast.error("Failed to copy magnet links to clipboard");
      }
    );
  }, []);

  const handleExportMagnetsTxt = useCallback(
    (items: JackettSearchResult[], filename = "jackett-magnets.txt") => {
      const magnets: string[] = [];
      let skipped = 0;
      for (const item of items) {
        const magnet = getPrimaryMagnetUri(item);
        if (magnet) {
          magnets.push(magnet);
        } else {
          skipped++;
        }
      }

      if (magnets.length === 0) {
        toast.error("No magnet links available to export");
        return;
      }

      const blob = new Blob([`${magnets.join("\n")}\n`], {
        type: "text/plain;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      const skippedSuffix = skipped > 0 ? ` (${skipped} skipped)` : "";
      toast.success(
        `Exported ${magnets.length} magnet link${magnets.length === 1 ? "" : "s"}${skippedSuffix}`
      );
    },
    []
  );

  const handleCopySearchLink = useCallback((): Promise<boolean> => {
    const href = typeof window !== "undefined" ? window.location.href : "";
    if (!href) return Promise.resolve(false);
    return navigator.clipboard.writeText(href).then(
      () => {
        toast.success("Copied search link to clipboard");
        return true;
      },
      () => {
        toast.error("Failed to copy search link");
        return false;
      }
    );
  }, []);

  // Only clean up the active search stream and batches on component unmount
  useEffect(() => {
    return () => {
      initialMountRanRef.current = false;
      cleanupSearch();
    };
  }, [cleanupSearch]);

  // Focus search input on initial mount (only when not hydrating an active URL search)
  useEffect(() => {
    if (!initialUrlState.q.trim()) {
      searchFormRef.current?.focus();
    }
  }, [initialUrlState.q]);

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
    initialQuery: initialUrlState.q,
    indexerSelection,
    setIndexerSelection,
    selectedCategories,
    setSelectedCategories: handleCategoriesChange,
    indexers,
    indexersLoading,
    indexersError,
    refetchIndexers,
    indexerStatuses,
    selectedIndexerFilters,
    handleIndexerFilterToggle,
    handleClearIndexerFilters,
    filterInput,
    setFilterInput,
    sortField,
    sortDirection,
    handleSortChange,
    facetFilters,
    setFacetFilters,
    fetchDataJackettWrapper,
    handleSearchAllIndexers,
    handleClearSearch,
    handleRetryFailedIndexers,
    cancelSearch,
    handleCopy,
    handleBulkCopyMagnets,
    handleExportMagnetsTxt,
    handleCopySearchLink,
    applySearchState,
    buildUrlState,
    notifyInfo,
    savedTorrentsState,
    indexerProfilesState,
    savedSearchesState,
    downloadClientsState,
    searchFormRef,
  };
};
