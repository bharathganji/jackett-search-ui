import { useEffect } from "react";

import type { Indexer, IndexerSelectionState } from "../types/indexer";

interface UseIndexerReconciliationProps {
  indexers: Indexer[];
  selectedIndexerFilters: string[];
  setSelectedIndexerFilters: (next: string[]) => void;
  urlIndexerOverride: IndexerSelectionState | null;
  setUrlIndexerOverride: (next: IndexerSelectionState | null) => void;
  persistedIndexerSelection: IndexerSelectionState;
  setPersistedIndexerSelection: (next: IndexerSelectionState) => void;
  setInfo: (info: string | null) => void;
  announcePolite: (message: string) => void;
}

/**
 * Reconciles persisted localStorage indexer selections, URL indexer overrides,
 * and active indexer filter chips against the live `/indexers` list.
 */
export function useIndexerReconciliation({
  indexers,
  selectedIndexerFilters,
  setSelectedIndexerFilters,
  urlIndexerOverride,
  setUrlIndexerOverride,
  persistedIndexerSelection,
  setPersistedIndexerSelection,
  setInfo,
  announcePolite,
}: UseIndexerReconciliationProps) {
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
            : { selectedIndexers: [], searchMode: "all" }
        );
      }
      return;
    }

    const persistedSelected = Array.isArray(
      persistedIndexerSelection?.selectedIndexers
    )
      ? persistedIndexerSelection.selectedIndexers
      : [];

    if (persistedSelected.length === 0) {
      if (persistedIndexerSelection?.searchMode === "selected") {
        setPersistedIndexerSelection({
          selectedIndexers: [],
          searchMode: "all",
        });
      }
      return;
    }

    const validIds = persistedSelected.filter((id) => liveIds.has(id));
    const removedIds = persistedSelected.filter((id) => !liveIds.has(id));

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
    setInfo,
    setPersistedIndexerSelection,
    setSelectedIndexerFilters,
    setUrlIndexerOverride,
    urlIndexerOverride,
  ]);
}
