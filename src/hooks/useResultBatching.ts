import { useCallback, useRef } from "react";

import type { JackettSearchResult } from "@/types/search";

import { mergeGroupedResults } from "../lib/mirrorGrouping";
import {
  filterValidSearchResults,
  isValidSearchResult,
} from "../lib/resultNormalizer";

interface UseResultBatchingProps {
  setResults: (
    updater: (prevResults: JackettSearchResult[]) => JackettSearchResult[]
  ) => void;
}

function getAdaptiveBatchThresholds(accumulatedCount: number): {
  batchSize: number;
  debounceMs: number;
} {
  if (accumulatedCount < 10) {
    return { batchSize: 10, debounceMs: 100 };
  }
  if (accumulatedCount < 100) {
    return { batchSize: 25, debounceMs: 150 };
  }
  if (accumulatedCount < 500) {
    return { batchSize: 50, debounceMs: 200 };
  }
  return { batchSize: 100, debounceMs: 250 };
}

export function useResultBatching({ setResults }: UseResultBatchingProps) {
  // Ref for batching results
  const batchRef = useRef<JackettSearchResult[]>([]);
  const batchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const processingBatchRef = useRef<boolean>(false);
  const accumulatedCountRef = useRef<number>(0);

  // Optimized batch processing function with race condition protection
  const processBatch = useCallback(() => {
    if (batchTimeoutRef.current) {
      clearTimeout(batchTimeoutRef.current);
      batchTimeoutRef.current = null;
    }

    if (processingBatchRef.current || batchRef.current.length === 0) {
      return;
    }

    processingBatchRef.current = true;
    const batchToProcess = [...batchRef.current];
    batchRef.current = [];

    const validBatchResults = filterValidSearchResults(batchToProcess);
    if (validBatchResults.length > 0) {
      accumulatedCountRef.current += validBatchResults.length;
      setResults((prevResults) =>
        mergeGroupedResults(prevResults, validBatchResults)
      );
    }

    processingBatchRef.current = false;
  }, [setResults]);

  // Add result to batch with adaptive batch sizing and debouncing
  const addResultToBatch = useCallback(
    (result: JackettSearchResult) => {
      // Validate the result before adding to batch
      if (!isValidSearchResult(result)) {
        return;
      }

      batchRef.current.push(result);

      // Clear existing timeout
      if (batchTimeoutRef.current) {
        clearTimeout(batchTimeoutRef.current);
        batchTimeoutRef.current = null;
      }

      const { batchSize, debounceMs } = getAdaptiveBatchThresholds(
        accumulatedCountRef.current
      );

      if (batchRef.current.length >= batchSize) {
        processBatch();
      } else {
        batchTimeoutRef.current = setTimeout(processBatch, debounceMs);
      }
    },
    [processBatch]
  );

  // Cleanup function for batches
  const cleanupBatches = useCallback(() => {
    batchRef.current = [];
    accumulatedCountRef.current = 0;
    processingBatchRef.current = false;
    if (batchTimeoutRef.current) {
      clearTimeout(batchTimeoutRef.current);
      batchTimeoutRef.current = null;
    }
  }, []);

  return {
    addResultToBatch,
    processBatch,
    cleanupBatches,
    batchRef,
    batchTimeoutRef,
    processingBatchRef,
  };
}
