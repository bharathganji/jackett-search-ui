import { useEffect, useRef } from "react";

interface UseResultsAnnouncerOptions {
  isStreaming: boolean;
  deferredFilter: string;
  isAnyFilterActive: boolean;
  totalUnfilteredCount: number;
  totalResults: number;
  selectedIndexerFilterCount: number;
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
  announcePolite,
  schedule,
  clear,
}: UseResultsAnnouncerOptions) {
  const prevStreamingRef = useRef(isStreaming);
  const hasMountedRef = useRef(false);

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
}
