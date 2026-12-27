import { useEffect, useRef } from "react";

import type { SortDirection, SortField } from "@/hooks/useUrlSearchState";

const SORT_FIELD_LABELS: Partial<Record<SortField, string>> = {
  BestMatch: "Best Match",
  Relevance: "Relevance",
  Title: "Title",
  Seeders: "Seeders",
  Leechers: "Leechers",
  Size: "Size",
  IndexerId: "Indexer",
  PublishDate: "Age",
};

interface UseResultsAnnouncerOptions {
  isStreaming: boolean;
  deferredFilter: string;
  isAnyFilterActive: boolean;
  totalUnfilteredCount: number;
  totalResults: number;
  selectedIndexerFilterCount: number;
  sortField?: SortField | undefined;
  sortDirection?: SortDirection | undefined;
  announcePolite: (message: string) => void;
  schedule: (key: string, fn: () => void, delayMs: number) => void;
  clear: (key: string) => void;
}

export function useResultsAnnouncer({
  isStreaming,
  deferredFilter,
  isAnyFilterActive,
  totalUnfilteredCount,
  totalResults,
  selectedIndexerFilterCount,
  sortField,
  sortDirection,
  announcePolite,
  schedule,
  clear,
}: UseResultsAnnouncerOptions) {
  const prevStreamingRef = useRef(isStreaming);
  const hasMountedRef = useRef(false);
  const prevSortRef = useRef<{
    field: SortField | undefined;
    direction: SortDirection | undefined;
  }>({ field: sortField, direction: sortDirection });

  // Debounced polite live announcements for result/filter count changes,
  // suppressed while SSE streaming is active and announced once streaming completes.
  useEffect(() => {
    const streamingJustFinished = prevStreamingRef.current && !isStreaming;
    prevStreamingRef.current = isStreaming;

    if (isStreaming) {
      clear("announce");
      return;
    }

    if (!hasMountedRef.current && !streamingJustFinished) {
      hasMountedRef.current = true;
      return;
    }
    hasMountedRef.current = true;

    const delay = streamingJustFinished ? 0 : 450;
    schedule(
      "announce",
      () => {
        const indexerSuffix =
          selectedIndexerFilterCount > 0
            ? `, filtered by ${selectedIndexerFilterCount} indexer${selectedIndexerFilterCount > 1 ? "s" : ""}`
            : "";
        const totalSuffix =
          isAnyFilterActive && totalUnfilteredCount !== totalResults
            ? ` (of ${totalUnfilteredCount.toLocaleString()})`
            : "";
        announcePolite(
          `${totalResults.toLocaleString()} result${totalResults === 1 ? "" : "s"} shown${totalSuffix}${indexerSuffix}`
        );
      },
      delay
    );

    return () => clear("announce");
  }, [
    announcePolite,
    clear,
    deferredFilter,
    isAnyFilterActive,
    isStreaming,
    schedule,
    selectedIndexerFilterCount,
    totalResults,
    totalUnfilteredCount,
  ]);

  // Immediate polite announcement when sort field or direction changes after mount
  useEffect(() => {
    const prev = prevSortRef.current;
    prevSortRef.current = { field: sortField, direction: sortDirection };

    if (isStreaming || !sortField || !sortDirection) return;
    if (prev.field === sortField && prev.direction === sortDirection) return;

    const label = SORT_FIELD_LABELS[sortField] ?? sortField;
    const directionLabel = sortDirection === "asc" ? "ascending" : "descending";
    announcePolite(`Sorted by ${label}, ${directionLabel}`);
  }, [announcePolite, isStreaming, sortDirection, sortField]);
}
