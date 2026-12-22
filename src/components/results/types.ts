import type { ReleaseRules } from "@/hooks/useReleaseRules";
import type { SavedSearchMetaInput } from "@/hooks/useSavedSearches";
import type { SortDirection, SortField } from "@/hooks/useUrlSearchState";
import type { DownloadSendResponse, DownloadTorrentItem } from "@/lib/api";
import type {
  BatchSendOverride,
  DownloadRoutingContext,
  DownloadSendOverride,
} from "@/lib/downloadRouting";
import type { LiveStatusBadge } from "@/lib/downloadStatus";
import type { QualityProfile } from "@/lib/qualityProfiles";
import type {
  JackettSearchResult,
  QualityPresetId,
  StructuredFacetFilters,
  StructuredSearchParams,
} from "@/types/search";

export interface ResultsIndexerFilterGroup {
  selectedIndexerFilters: string[];
  onToggleIndexerFilter?: ((indexerId: string) => void) | undefined;
  onClearIndexerFilters: () => void;
}

export interface ResultsFilterSortGroup {
  filterInput?: string | undefined;
  onFilterInputChange?:
    ((value: string | ((prev: string) => string)) => void) | undefined;
  sortField?: SortField | undefined;
  sortDirection?: SortDirection | undefined;
  onSortChange?:
    ((field: SortField, direction: SortDirection) => void) | undefined;
  facetFilters?: StructuredFacetFilters | undefined;
  onFacetFiltersChange?:
    | ((
        updater:
          | StructuredFacetFilters
          | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
      ) => void)
    | undefined;
  onPivotMediaSearch?: ((params: StructuredSearchParams) => void) | undefined;
}

export interface ResultsQualityAndRulesGroup {
  qualityPreset?: QualityPresetId | undefined;
  onQualityPresetChange?: ((preset: QualityPresetId) => void) | undefined;
  qualityProfiles?: readonly QualityProfile[] | undefined;
  customQualityProfiles?: readonly QualityProfile[] | undefined;
  onOpenStudio?: ((tab: "profiles" | "rules" | "hidden") => void) | undefined;
  releaseRules?: ReleaseRules | undefined;
  bypassReleaseRules?: boolean | undefined;
  onToggleBypassReleaseRules?: (() => void) | undefined;
  onBlockReleaseGroup?: ((group: string) => void) | undefined;
  hiddenKeys?: ReadonlySet<string> | undefined;
  onHideResult?: ((result: JackettSearchResult) => void) | undefined;
  onHideMany?: ((results: JackettSearchResult[]) => void) | undefined;
  onRestoreHidden?: (() => void) | undefined;
}

export interface ResultsSavedAndExportGroup {
  savedKeys?: Set<string> | undefined;
  onToggleSave?: ((result: JackettSearchResult) => void) | undefined;
  onSaveMany?: ((results: JackettSearchResult[]) => number) | undefined;
  onBulkCopyMagnets?: ((results: JackettSearchResult[]) => void) | undefined;
  onExportMagnetsTxt?: ((results: JackettSearchResult[]) => void) | undefined;
  onCopySearchLink?: (() => Promise<boolean>) | undefined;
  onSaveSearch?:
    ((name: string, meta?: SavedSearchMetaInput) => void) | undefined;
  existingSavedCollections?: string[] | undefined;
  hasSavedSearchBaseline?: boolean | undefined;
  canMarkSavedSearchSeen?: boolean | undefined;
  unseenKeys?: ReadonlySet<string> | undefined;
  onMarkSavedSearchSeen?: (() => void) | undefined;
}

export interface ResultsDownloadsGroup {
  onSendToClient?:
    | ((
        result: JackettSearchResult,
        keyOverride?: string,
        sendOverride?: DownloadSendOverride
      ) => void)
    | undefined;
  onBulkSendToClient?:
    | ((
        results: JackettSearchResult[],
        batchOverride?: BatchSendOverride
      ) => Promise<DownloadSendResponse | null> | void)
    | undefined;
  activeClientName?: string | undefined;
  downloadRouting?: DownloadRoutingContext | undefined;
  sendingKeys?: Set<string> | undefined;
  sentKeys?: Set<string> | undefined;
  liveStatusByHash?: ReadonlyMap<string, DownloadTorrentItem> | undefined;
  liveBadgeByHash?: ReadonlyMap<string, LiveStatusBadge> | undefined;
  liveQueueTorrents?: readonly DownloadTorrentItem[] | undefined;
  batchSending?: boolean | undefined;
}

export interface ResultsTableProps {
  results: JackettSearchResult[];
  searchQuery: string;
  isStreaming?: boolean | undefined;
  onCopy: (type: "magnet" | "source" | "infohash", content: string) => void;
  indexerFilter: ResultsIndexerFilterGroup;
  filterSort?: ResultsFilterSortGroup | undefined;
  qualityAndRules?: ResultsQualityAndRulesGroup | undefined;
  savedAndExport?: ResultsSavedAndExportGroup | undefined;
  downloads?: ResultsDownloadsGroup | undefined;
}
