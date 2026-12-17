import { useCallback, useRef } from "react";

import type { JackettSearchResult } from "@/types/search";

import {
  type IncrementalMirrorGrouper,
  createIncrementalMirrorGrouper,
} from "../lib/mirrorGrouping";
import {
  filterValidSearchResults,
  isValidSearchResult,
} from "../lib/resultNormalizer";

interface UseResultBatchingProps {
  setResults: (
    updater: (prevResults: JackettSearchResult[]) => JackettSearchResult[]
  ) => void;
}

export interface CleanupBatchesOptions {
  preserveGrouped?: boolean;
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
  const grouperRef = useRef<IncrementalMirrorGrouper | null>(null);

  const getGrouper = useCallback((): IncrementalMirrorGrouper => {
    if (!grouperRef.current) {
      grouperRef.current = createIncrementalMirrorGrouper();
    }
    return grouperRef.current;
  }, []);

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
      const nextGrouped = getGrouper().addBatch(validBatchResults);
      setResults(() => nextGrouped);
    }

    processingBatchRef.current = false;
  }, [getGrouper, setResults]);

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

  // Seed incremental grouper from an existing grouped results snapshot (e.g. cache hit or retry)
  const seedGroupedResults = useCallback(
    (existing: JackettSearchResult[]) => {
      getGrouper().reset(existing);
      accumulatedCountRef.current = existing.length;
    },
    [getGrouper]
  );

  // Return the current grouped snapshot without re-grouping
  const getGroupedResults = useCallback((): JackettSearchResult[] => {
    return getGrouper().getSnapshot();
  }, [getGrouper]);

  // Cleanup function for batches
  const cleanupBatches = useCallback(
    (options?: CleanupBatchesOptions) => {
      batchRef.current = [];
      processingBatchRef.current = false;
      if (batchTimeoutRef.current) {
        clearTimeout(batchTimeoutRef.current);
        batchTimeoutRef.current = null;
      }
      if (!options?.preserveGrouped) {
        accumulatedCountRef.current = 0;
        getGrouper().reset();
      }
    },
    [getGrouper]
  );

  return {
    addResultToBatch,
    processBatch,
    cleanupBatches,
    seedGroupedResults,
    getGroupedResults,
    batchRef,
    batchTimeoutRef,
    processingBatchRef,
  };
}
