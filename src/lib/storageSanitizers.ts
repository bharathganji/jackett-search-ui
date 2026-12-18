import type { IndexerSelectionState } from "@/types/indexer";

export interface DownloadClientPrefs {
  clientId: string;
  category: string;
  paused: boolean | null;
  tags: string[] | null;
  savePath: string;
}

export const DEFAULT_DOWNLOAD_CLIENT_PREFS: DownloadClientPrefs = {
  clientId: "",
  category: "",
  paused: null,
  tags: null,
  savePath: "",
};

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

export function sanitizeDownloadClientPrefs(raw: unknown): DownloadClientPrefs {
  if (!isPlainObject(raw)) {
    return DEFAULT_DOWNLOAD_CLIENT_PREFS;
  }

  const clientId = typeof raw.clientId === "string" ? raw.clientId : "";
  const category = typeof raw.category === "string" ? raw.category : "";
  const paused = typeof raw.paused === "boolean" ? raw.paused : null;
  const tags = Array.isArray(raw.tags)
    ? Array.from(
        new Set(
          raw.tags
            .filter((item): item is string => typeof item === "string")
            .map((item) => item.trim())
            .filter(Boolean)
        )
      )
    : null;
  const savePath = typeof raw.savePath === "string" ? raw.savePath : "";

  return {
    clientId,
    category,
    paused,
    tags,
    savePath,
  };
}
