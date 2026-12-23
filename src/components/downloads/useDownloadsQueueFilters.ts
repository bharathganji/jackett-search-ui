import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type { DownloadClientInfo, DownloadTorrentItem } from "@/lib/api";
import {
  type QueueFilterTab,
  type QueueSortKey,
  collectQueueCategories,
  collectQueueTags,
  countQueueTabs,
  filterAndSortQueueTorrents,
  hasSameStaticQueueMetadata,
  isStaticQueueSortKey,
} from "@/lib/downloadQueueUtils";

const EMPTY_STRING_ARRAY: string[] = [];

function areStringListsEqual(a: readonly string[], b: readonly string[]) {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

interface UseDownloadsQueueFiltersOptions {
  open: boolean;
  clientName: string;
  activeClient?: DownloadClientInfo | undefined;
  selectedClientId?: string | undefined;
  torrents: DownloadTorrentItem[];
}

interface PreviousFilterCache {
  torrents: readonly DownloadTorrentItem[];
  activeTab: QueueFilterTab;
  deferredQueueSearch: string;
  effectiveCategory: string;
  effectiveTag: string;
  sortKey: QueueSortKey;
  result: DownloadTorrentItem[];
}

export function useDownloadsQueueFilters({
  open,
  clientName,
  activeClient,
  selectedClientId,
  torrents,
}: UseDownloadsQueueFiltersOptions) {
  const [activeTab, setActiveTab] = useState<QueueFilterTab>("all");
  const [queueSearch, setQueueSearch] = useState("");
  const deferredQueueSearch = useDeferredValue(queueSearch);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedTag, setSelectedTag] = useState("");
  const [sortKey, setSortKey] = useState<QueueSortKey>("added_desc");

  const resolvedClientId = selectedClientId ?? activeClient?.id;

  const resetFilters = useCallback(() => {
    setQueueSearch("");
    setSelectedCategory("");
    setSelectedTag("");
  }, []);

  const resetAllFiltersAndTab = useCallback(() => {
    setActiveTab("all");
    resetFilters();
  }, [resetFilters]);

  useEffect(() => {
    if (!open) resetFilters();
  }, [open, resetFilters]);

  useEffect(() => {
    resetFilters();
  }, [resolvedClientId, clientName, resetFilters]);

  const supportsCategories = activeClient?.supports_categories ?? false;
  const supportsTags = activeClient?.supports_tags ?? false;
  const tagLabel = activeClient?.type === "transmission" ? "Labels" : "Tags";

  const prevCountsRef = useRef<ReturnType<typeof countQueueTabs> | null>(null);
  const counts = useMemo(() => {
    const next = countQueueTabs(torrents);
    const prev = prevCountsRef.current;
    if (
      prev &&
      prev.all === next.all &&
      prev.downloading === next.downloading &&
      prev.seeding === next.seeding &&
      prev.paused === next.paused &&
      prev.error === next.error
    ) {
      return prev;
    }
    prevCountsRef.current = next;
    return next;
  }, [torrents]);

  const prevCategoriesRef = useRef<string[]>(EMPTY_STRING_ARRAY);
  const categoryOptions = useMemo(() => {
    if (!supportsCategories) {
      prevCategoriesRef.current = EMPTY_STRING_ARRAY;
      return EMPTY_STRING_ARRAY;
    }
    const next = collectQueueCategories(activeClient, torrents);
    if (areStringListsEqual(prevCategoriesRef.current, next)) {
      return prevCategoriesRef.current;
    }
    prevCategoriesRef.current = next;
    return next;
  }, [activeClient, supportsCategories, torrents]);

  const prevTagsRef = useRef<string[]>(EMPTY_STRING_ARRAY);
  const tagOptions = useMemo(() => {
    if (!supportsTags) {
      prevTagsRef.current = EMPTY_STRING_ARRAY;
      return EMPTY_STRING_ARRAY;
    }
    const next = collectQueueTags(activeClient, torrents);
    if (areStringListsEqual(prevTagsRef.current, next)) {
      return prevTagsRef.current;
    }
    prevTagsRef.current = next;
    return next;
  }, [activeClient, supportsTags, torrents]);

  const effectiveCategory = supportsCategories ? selectedCategory : "";
  const effectiveTag = supportsTags ? selectedTag : "";

  const prevFilterCacheRef = useRef<PreviousFilterCache | null>(null);
  const visibleTorrents = useMemo(() => {
    const prev = prevFilterCacheRef.current;
    if (
      prev &&
      isStaticQueueSortKey(sortKey) &&
      prev.activeTab === activeTab &&
      prev.deferredQueueSearch === deferredQueueSearch &&
      prev.effectiveCategory === effectiveCategory &&
      prev.effectiveTag === effectiveTag &&
      prev.sortKey === sortKey &&
      prev.torrents.length === torrents.length
    ) {
      let metadataUnchanged = true;
      let changedByHash: Map<string, DownloadTorrentItem> | null = null;
      for (let i = 0; i < torrents.length; i++) {
        const prevItem = prev.torrents[i]!;
        const nextItem = torrents[i]!;
        if (prevItem === nextItem) continue;
        if (!hasSameStaticQueueMetadata(prevItem, nextItem)) {
          metadataUnchanged = false;
          break;
        }
        if (!changedByHash) changedByHash = new Map();
        changedByHash.set(nextItem.info_hash, nextItem);
      }

      if (metadataUnchanged) {
        if (!changedByHash) {
          prevFilterCacheRef.current = { ...prev, torrents };
          return prev.result;
        }
        let anyVisibleChanged = false;
        const reused = prev.result.map((item) => {
          const updated = changedByHash!.get(item.info_hash);
          if (updated && updated !== item) {
            anyVisibleChanged = true;
            return updated;
          }
          return item;
        });
        const finalResult = anyVisibleChanged ? reused : prev.result;
        prevFilterCacheRef.current = {
          ...prev,
          torrents,
          result: finalResult,
        };
        return finalResult;
      }
    }

    const nextResult = filterAndSortQueueTorrents(
      torrents,
      activeTab,
      deferredQueueSearch,
      sortKey,
      {
        category: effectiveCategory,
        tag: effectiveTag,
      }
    );
    prevFilterCacheRef.current = {
      torrents,
      activeTab,
      deferredQueueSearch,
      effectiveCategory,
      effectiveTag,
      sortKey,
      result: nextResult,
    };
    return nextResult;
  }, [
    activeTab,
    deferredQueueSearch,
    effectiveCategory,
    effectiveTag,
    sortKey,
    torrents,
  ]);

  const hasActiveFilters =
    activeTab !== "all" ||
    queueSearch.trim().length > 0 ||
    (supportsCategories && selectedCategory !== "") ||
    (supportsTags && selectedTag !== "");

  const tabs = useMemo<
    Array<{ id: QueueFilterTab; label: string; count: number }>
  >(
    () => [
      { id: "all", label: "All", count: counts.all },
      { id: "downloading", label: "Downloading", count: counts.downloading },
      { id: "seeding", label: "Seeding", count: counts.seeding },
      { id: "paused", label: "Paused", count: counts.paused },
      { id: "error", label: "Error", count: counts.error },
    ],
    [counts]
  );

  return {
    activeTab,
    setActiveTab,
    queueSearch,
    setQueueSearch,
    selectedCategory,
    setSelectedCategory,
    selectedTag,
    setSelectedTag,
    sortKey,
    setSortKey,
    resolvedClientId,
    resetFilters,
    resetAllFiltersAndTab,
    categoryOptions,
    tagOptions,
    supportsCategories,
    supportsTags,
    tagLabel,
    visibleTorrents,
    hasActiveFilters,
    tabs,
  };
}
