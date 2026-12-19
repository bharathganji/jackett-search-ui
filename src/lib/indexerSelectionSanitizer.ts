import type { IndexerSelectionState } from "@/types/indexer";

export const DEFAULT_INDEXER_SELECTION: IndexerSelectionState = {
  selectedIndexers: [],
  searchMode: "all",
};

export function isPlainObject(raw: unknown): raw is Record<string, unknown> {
  return typeof raw === "object" && raw !== null && !Array.isArray(raw);
}

export function sanitizeIndexerSelection(raw: unknown): IndexerSelectionState {
  if (!isPlainObject(raw)) {
    return DEFAULT_INDEXER_SELECTION;
  }

  const selectedIndexers = Array.isArray(raw.selectedIndexers)
    ? Array.from(
        new Set(
          raw.selectedIndexers
            .filter((item): item is string => typeof item === "string")
            .map((item) => item.trim())
            .filter(Boolean)
        )
      )
    : [];

  const searchMode = raw.searchMode === "selected" ? "selected" : "all";

  return {
    selectedIndexers,
    searchMode,
  };
}
