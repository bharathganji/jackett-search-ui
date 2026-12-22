import { useCallback, useEffect, useMemo, useState } from "react";

import type { DownloadClientInfo, DownloadTorrentItem } from "@/lib/api";
import {
  type QueueFilterTab,
  type QueueSortKey,
  collectQueueCategories,
  collectQueueTags,
  countQueueTabs,
  filterAndSortQueueTorrents,
} from "@/lib/downloadQueueUtils";

interface UseDownloadsQueueFiltersOptions {
  open: boolean;
  clientName: string;
  activeClient?: DownloadClientInfo | undefined;
  selectedClientId?: string | undefined;
  torrents: DownloadTorrentItem[];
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

  const counts = useMemo(() => countQueueTabs(torrents), [torrents]);

  const categoryOptions = useMemo(
    () => collectQueueCategories(activeClient, torrents),
    [activeClient, torrents]
  );

  const tagOptions = useMemo(
    () => collectQueueTags(activeClient, torrents),
    [activeClient, torrents]
  );

  const supportsCategories = activeClient?.supports_categories ?? false;
  const supportsTags = activeClient?.supports_tags ?? false;
  const tagLabel = activeClient?.type === "transmission" ? "Labels" : "Tags";

  const visibleTorrents = useMemo(
    () =>
      filterAndSortQueueTorrents(torrents, activeTab, queueSearch, sortKey, {
        category: supportsCategories ? selectedCategory : "",
        tag: supportsTags ? selectedTag : "",
      }),
    [
      activeTab,
      queueSearch,
      selectedCategory,
      selectedTag,
      sortKey,
      supportsCategories,
      supportsTags,
      torrents,
    ]
  );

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
