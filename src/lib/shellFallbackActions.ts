import type { SearchPipelineHandle } from "@/components/lazy/SearchPipelineController";
import type { RecentSearchEntry } from "@/hooks/useRecentSearches";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import type { SearchSyncStateSnapshot } from "@/hooks/useSearchUrlSync";
import type { UrlSearchState } from "@/hooks/useUrlSearchState";
import type {
  JackettBackupPayload,
  applyBackupImport,
} from "@/lib/backupUtils";
import { toast } from "@/lib/toast";
import type { JackettSearchResult, QualityPresetId } from "@/types/search";

const NOOP = () => {};

export type PendingSearchAction =
  | { type: "submit"; query?: string | undefined }
  | { type: "browse"; categoryId?: number | undefined }
  | { type: "suggestion"; suggestion: string }
  | {
      type: "applySaved";
      state: UrlSearchState;
      recipe?: SavedSearchRecipe | undefined;
    }
  | { type: "replayRecent"; entry: RecentSearchEntry }
  | { type: "clear" };

export function dispatchPipelineAction(
  handle: SearchPipelineHandle,
  action: PendingSearchAction
): void {
  if (action.type === "submit") handle.submitQuery(action.query);
  else if (action.type === "browse") handle.browseLatest(action.categoryId);
  else if (action.type === "suggestion")
    handle.suggestionClick(action.suggestion);
  else if (action.type === "applySaved")
    handle.applySavedSearch(action.state, action.recipe);
  else if (action.type === "replayRecent")
    handle.replayRecentSearch(action.entry);
  else handle.clearAllSearch();
}

export function buildUrlStateFromSnapshot(
  cur: SearchSyncStateSnapshot
): UrlSearchState {
  return {
    q: cur.activeSearchQuery,
    mode: cur.searchMode,
    indexers:
      cur.indexerSelection.searchMode === "selected"
        ? cur.indexerSelection.selectedIndexers
        : [],
    categories: cur.selectedCategories,
    fi: cur.selectedIndexerFilters,
    f: cur.filterInput,
    sort: cur.sortField,
    dir: cur.sortDirection,
    qualityPreset: cur.qualityPreset,
    structured: cur.structuredParams,
    facets: cur.facetFilters,
  };
}

type BackupImportDeps = Parameters<typeof applyBackupImport>[2];

export function applyShellBackupImport(
  payload: JackettBackupPayload,
  mode: "merge" | "replace",
  deps: {
    importProfiles: BackupImportDeps["importProfiles"];
    importSavedSearches: BackupImportDeps["importSavedSearches"];
    importSavedTorrents?: BackupImportDeps["importSavedTorrents"] | undefined;
    importHiddenReleases?: BackupImportDeps["importHiddenReleases"] | undefined;
    importCustomProfiles?: BackupImportDeps["importCustomProfiles"] | undefined;
    importReleaseRules?: BackupImportDeps["importReleaseRules"] | undefined;
    importDownloadClientPrefs?:
      BackupImportDeps["importDownloadClientPrefs"] | undefined;
    setQualityPreset: (preset: QualityPresetId) => void;
    notifyInfo: (msg: string) => void;
  }
): void {
  void import("@/lib/backupUtils").then(({ applyBackupImport: runImport }) => {
    deps.notifyInfo(
      runImport(payload, mode, {
        importProfiles: deps.importProfiles,
        importSavedSearches: deps.importSavedSearches,
        importSavedTorrents: deps.importSavedTorrents ?? (() => 0),
        importHiddenReleases: deps.importHiddenReleases ?? NOOP,
        importCustomProfiles: deps.importCustomProfiles ?? NOOP,
        importReleaseRules: deps.importReleaseRules ?? NOOP,
        importDownloadClientPrefs: deps.importDownloadClientPrefs ?? NOOP,
        setQualityPreset: deps.setQualityPreset,
      })
    );
  });
}

export function copySingleFallback(
  type: "magnet" | "source" | "infohash",
  content: string
): void {
  const label = type === "infohash" ? "InfoHash" : `${type} link`;
  navigator.clipboard.writeText(content).then(
    () => toast.success(`Copied ${label} to clipboard`),
    () => toast.error(`Failed to copy ${label} to clipboard`)
  );
}

export function bulkCopyMagnetsFallback(items: JackettSearchResult[]): void {
  void import("@/lib/resultNormalizer").then(({ getPrimaryMagnetUri }) => {
    const magnets = items
      .map((item) => getPrimaryMagnetUri(item))
      .filter((m): m is string => Boolean(m));
    if (magnets.length === 0) {
      toast.error("No magnet links available in selected items");
      return;
    }
    void navigator.clipboard
      .writeText(magnets.join("\n"))
      .then(() => toast.success(`Copied ${magnets.length} magnet links`));
  });
}

export function exportMagnetsTxtFallback(
  items: JackettSearchResult[],
  filename = "jackett-magnets.txt"
): void {
  void import("@/lib/resultNormalizer").then(({ getPrimaryMagnetUri }) => {
    const magnets = items
      .map((item) => getPrimaryMagnetUri(item))
      .filter((m): m is string => Boolean(m));
    if (magnets.length === 0) {
      toast.error("No magnet links available to export");
      return;
    }
    const blob = new Blob([`${magnets.join("\n")}\n`], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${magnets.length} magnet links`);
  });
}
