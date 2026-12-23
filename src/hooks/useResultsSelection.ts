import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { getResultKey, getRowId } from "@/lib/resultNormalizer";
import type { JackettSearchResult } from "@/types/search";

interface UseResultsSelectionOptions {
  sortedResults: JackettSearchResult[];
  searchQuery: string;
  announcePolite: (message: string) => void;
  restoreFocus: (getTarget: () => HTMLElement | null) => void;
  filterInputRef: RefObject<HTMLInputElement | null>;
}

export function useResultsSelection({
  sortedResults,
  searchQuery,
  announcePolite,
  restoreFocus,
  filterInputRef,
}: UseResultsSelectionOptions) {
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const lastSelectedIndexRef = useRef<number | null>(null);

  // Reset batch selection when searchQuery changes
  useEffect(() => {
    setSelectedKeys(new Set());
    lastSelectedIndexRef.current = null;
  }, [searchQuery]);

  // Occurrence-indexed per-row keys (namespaced by IndexerId so cross-indexer
  // duplicates have distinct keys, and same-indexer duplicates get deterministic
  // occurrence suffixes without depending on virtualized list index).
  const { rowKeys, rowKeyToIndex } = useMemo(() => {
    const counts = new Map<string, number>();
    const indexByKey = new Map<string, number>();
    const keys = sortedResults.map((r, index) => {
      const base = getRowId(r);
      const count = counts.get(base) ?? 0;
      counts.set(base, count + 1);
      const key = count === 0 ? base : `${base}#${count}`;
      indexByKey.set(key, index);
      return key;
    });
    return { rowKeys: keys, rowKeyToIndex: indexByKey };
  }, [sortedResults]);

  const selectedVisibleResults = useMemo(() => {
    if (selectedKeys.size === 0 || sortedResults.length === 0) return [];
    if (selectedKeys.size < sortedResults.length) {
      const matchedIndices: number[] = [];
      for (const key of selectedKeys) {
        const index = rowKeyToIndex.get(key);
        if (index !== undefined) {
          matchedIndices.push(index);
        }
      }
      if (matchedIndices.length === 0) return [];
      matchedIndices.sort((a, b) => a - b);
      return matchedIndices.map((index) => sortedResults[index]!);
    }
    return sortedResults.filter((_, index) => {
      const key = rowKeys[index];
      return key !== undefined && selectedKeys.has(key);
    });
  }, [sortedResults, rowKeys, rowKeyToIndex, selectedKeys]);

  const selectedVisibleCount = selectedVisibleResults.length;
  const allVisibleSelected =
    sortedResults.length > 0 && selectedVisibleCount === sortedResults.length;
  const someVisibleSelected =
    selectedVisibleCount > 0 && selectedVisibleCount < sortedResults.length;

  const handleToggleSelectAll = useCallback(() => {
    if (allVisibleSelected) {
      setSelectedKeys((prev) => {
        const next = new Set(prev);
        for (const k of rowKeys) next.delete(k);
        return next;
      });
      announcePolite("Cleared row selection");
    } else {
      setSelectedKeys((prev) => {
        const next = new Set(prev);
        for (const k of rowKeys) next.add(k);
        return next;
      });
      announcePolite(
        `Selected ${rowKeys.length} visible result${rowKeys.length === 1 ? "" : "s"}`
      );
    }
  }, [allVisibleSelected, announcePolite, rowKeys]);

  const handleToggleRowSelect = useCallback(
    (key: string, index: number, shiftKey: boolean) => {
      const anchorIndex = lastSelectedIndexRef.current;
      lastSelectedIndexRef.current = index;
      setSelectedKeys((prev) => {
        const next = new Set(prev);
        if (
          shiftKey &&
          anchorIndex !== null &&
          anchorIndex >= 0 &&
          anchorIndex < rowKeys.length
        ) {
          const start = Math.min(anchorIndex, index);
          const end = Math.max(anchorIndex, index);
          const shouldSelect = !prev.has(key);
          for (let i = start; i <= end; i++) {
            const k = rowKeys[i];
            if (k) {
              if (shouldSelect) next.add(k);
              else next.delete(k);
            }
          }
        } else {
          if (next.has(key)) next.delete(key);
          else next.add(key);
        }
        return next;
      });
    },
    [rowKeys]
  );

  const handleClearSelection = useCallback(() => {
    setSelectedKeys(new Set());
    lastSelectedIndexRef.current = null;
    announcePolite("Selection cleared");
    restoreFocus(() => filterInputRef.current);
  }, [announcePolite, filterInputRef, restoreFocus]);

  const deselectResults = useCallback(
    (resultKeysToRemove: ReadonlySet<string>) => {
      if (resultKeysToRemove.size === 0) return;
      setSelectedKeys((prev) => {
        if (prev.size === 0) return prev;
        let changed = false;
        const next = new Set(prev);
        for (let i = 0; i < sortedResults.length; i++) {
          const r = sortedResults[i];
          const rk = rowKeys[i];
          if (
            r &&
            rk &&
            next.has(rk) &&
            resultKeysToRemove.has(getResultKey(r))
          ) {
            next.delete(rk);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    },
    [sortedResults, rowKeys]
  );

  const selectResults = useCallback(
    (itemsToSelect: readonly JackettSearchResult[]) => {
      if (itemsToSelect.length === 0) return;
      const targetKeys = new Set(
        itemsToSelect.map((item) => getResultKey(item))
      );
      const matchedRowKeys = new Set<string>();
      for (let i = 0; i < sortedResults.length; i++) {
        const r = sortedResults[i];
        const rk = rowKeys[i];
        if (r && rk && targetKeys.has(getResultKey(r))) {
          matchedRowKeys.add(rk);
        }
      }
      if (matchedRowKeys.size < itemsToSelect.length) {
        for (const item of itemsToSelect) {
          matchedRowKeys.add(getRowId(item));
        }
      }
      if (matchedRowKeys.size === 0) return;
      setSelectedKeys(matchedRowKeys);
      announcePolite(
        `Staged ${matchedRowKeys.size} missing episode${matchedRowKeys.size === 1 ? "" : "s"} for batch actions`
      );
    },
    [sortedResults, rowKeys, announcePolite]
  );

  return {
    rowKeys,
    selectedKeys,
    selectedVisibleResults,
    selectedVisibleCount,
    allVisibleSelected,
    someVisibleSelected,
    handleToggleSelectAll,
    handleToggleRowSelect,
    handleClearSelection,
    deselectResults,
    selectResults,
  };
}
