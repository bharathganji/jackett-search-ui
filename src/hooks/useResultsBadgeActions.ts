import { type RefObject, useCallback, useEffect, useState } from "react";

import { useLocalStorage } from "@/hooks/usePersistentState";
import type { SavedSearchMetaInput } from "@/hooks/useSavedSearches";
import {
  toggleBadgeInFacets,
  toggleExclusionTerm,
  toggleReleaseGroupInFacets,
} from "@/lib/badgeFilterActions";
import {
  DEFAULT_FACET_FILTERS,
  type RowDensity,
  type StructuredFacetFilters,
} from "@/types/search";

interface UseResultsBadgeActionsOptions {
  setFilterInput: (value: string | ((prev: string) => string)) => void;
  setFacets: (
    updater:
      | StructuredFacetFilters
      | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
  ) => void;
  onToggleIndexerFilter?: ((indexerId: string) => void) | undefined;
  onClearIndexerFilters: () => void;
  onCopySearchLink?: (() => Promise<boolean>) | undefined;
  onSaveSearch?:
    ((name: string, meta?: SavedSearchMetaInput) => void) | undefined;
  filterInputRef: RefObject<HTMLInputElement | null>;
  saveSearchBtnRef: RefObject<HTMLButtonElement | null>;
  restoreFocus: (getEl: () => HTMLElement | null) => void;
  schedule: (key: string, fn: () => void, ms: number) => void;
}

export function useResultsBadgeActions({
  setFilterInput,
  setFacets,
  onToggleIndexerFilter,
  onClearIndexerFilters,
  onCopySearchLink,
  onSaveSearch,
  filterInputRef,
  saveSearchBtnRef,
  restoreFocus,
  schedule,
}: UseResultsBadgeActionsOptions) {
  const [rowDensity, setRowDensity] = useLocalStorage<RowDensity>(
    "jackett-row-density",
    "comfortable"
  );
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );
  const [linkCopied, setLinkCopied] = useState(false);
  const [savingSearch, setSavingSearch] = useState(false);
  const [saveSearchName, setSaveSearchName] = useState("");
  const [saveSearchCollection, setSaveSearchCollection] = useState("");
  const [saveSearchTags, setSaveSearchTags] = useState("");
  const [searchSaved, setSearchSaved] = useState(false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleRowDensity = useCallback(() => {
    setRowDensity((prev) => (prev === "compact" ? "comfortable" : "compact"));
  }, [setRowDensity]);

  const handleBadgeClick = useCallback(
    (badge: string, altKey: boolean) => {
      if (altKey) {
        setFilterInput((prev) => toggleExclusionTerm(prev, badge));
        return;
      }
      setFacets((prev) => toggleBadgeInFacets(prev, badge) ?? prev);
    },
    [setFacets, setFilterInput]
  );

  const handleReleaseGroupClick = useCallback(
    (group: string, altKey: boolean) => {
      if (altKey) {
        setFilterInput((prev) => toggleExclusionTerm(prev, group));
        return;
      }
      setFacets((prev) => toggleReleaseGroupInFacets(prev, group));
    },
    [setFacets, setFilterInput]
  );

  const handleFilterReleaseGroup = useCallback(
    (group: string) => {
      setFacets((prev) => toggleReleaseGroupInFacets(prev, group));
    },
    [setFacets]
  );

  const handleIndexerClick = useCallback(
    (indexerId: string, altKey: boolean) => {
      if (altKey) {
        setFilterInput((prev) => toggleExclusionTerm(prev, indexerId));
        return;
      }
      onToggleIndexerFilter?.(indexerId);
    },
    [onToggleIndexerFilter, setFilterInput]
  );

  const handleClearAllFilters = useCallback(() => {
    setFilterInput("");
    setFacets(DEFAULT_FACET_FILTERS);
    onClearIndexerFilters();
    restoreFocus(() => filterInputRef.current);
  }, [
    filterInputRef,
    onClearIndexerFilters,
    restoreFocus,
    setFacets,
    setFilterInput,
  ]);

  const handleCopyLinkClick = useCallback(async () => {
    if (!onCopySearchLink) return;
    const ok = await onCopySearchLink();
    if (ok) {
      setLinkCopied(true);
      schedule("linkCopy", () => setLinkCopied(false), 1500);
    }
  }, [onCopySearchLink, schedule]);

  const handleSaveSearchSubmit = useCallback(() => {
    const trimmed = saveSearchName.trim();
    if (!trimmed || !onSaveSearch) return;
    const collection = saveSearchCollection.trim() || undefined;
    const tags = saveSearchTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const meta =
      collection || tags.length > 0
        ? {
            ...(collection ? { collection } : {}),
            ...(tags.length > 0 ? { tags } : {}),
          }
        : undefined;
    if (meta) {
      onSaveSearch(trimmed, meta);
    } else {
      onSaveSearch(trimmed);
    }
    setSavingSearch(false);
    setSaveSearchCollection("");
    setSaveSearchTags("");
    setSearchSaved(true);
    restoreFocus(() => saveSearchBtnRef.current);
    schedule("saveSearch", () => setSearchSaved(false), 1600);
  }, [
    onSaveSearch,
    restoreFocus,
    saveSearchBtnRef,
    saveSearchCollection,
    saveSearchName,
    saveSearchTags,
    schedule,
  ]);

  return {
    isMobile,
    rowDensity,
    toggleRowDensity,
    linkCopied,
    savingSearch,
    setSavingSearch,
    saveSearchName,
    setSaveSearchName,
    saveSearchCollection,
    setSaveSearchCollection,
    saveSearchTags,
    setSaveSearchTags,
    searchSaved,
    handleBadgeClick,
    handleReleaseGroupClick,
    handleFilterReleaseGroup,
    handleIndexerClick,
    handleClearAllFilters,
    handleCopyLinkClick,
    handleSaveSearchSubmit,
  };
}
