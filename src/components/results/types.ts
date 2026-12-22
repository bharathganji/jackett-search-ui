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

export interface ResultsTableProps {
  results: JackettSearchResult[];
  onCopy: (type: "magnet" | "source" | "infohash", content: string) => void;
  selectedIndexerFilters: string[];
  onToggleIndexerFilter?: ((indexerId: string) => void) | undefined;
  searchQuery: string;
  onClearIndexerFilters: () => void;
  isStreaming?: boolean;
  filterInput?: string;
  onFilterInputChange?: (value: string | ((prev: string) => string)) => void;
  sortField?: SortField;
  sortDirection?: SortDirection;
  onSortChange?: (field: SortField, direction: SortDirection) => void;
  qualityPreset?: QualityPresetId | undefined;
  onQualityPresetChange?: ((preset: QualityPresetId) => void) | undefined;
  qualityProfiles?: readonly QualityProfile[] | undefined;
  customQualityProfiles?: readonly QualityProfile[] | undefined;
  onOpenStudio?: ((tab: "profiles" | "rules" | "hidden") => void) | undefined;
  releaseRules?: ReleaseRules | undefined;
  bypassReleaseRules?: boolean | undefined;
  onToggleBypassReleaseRules?: (() => void) | undefined;
  onBlockReleaseGroup?: ((group: string) => void) | undefined;
  facetFilters?: StructuredFacetFilters;
  onFacetFiltersChange?: (
    updater:
      | StructuredFacetFilters
      | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
  ) => void;
  savedKeys?: Set<string>;
  onToggleSave?: (result: JackettSearchResult) => void;
  onSaveMany?: (results: JackettSearchResult[]) => number;
  onBulkCopyMagnets?: (results: JackettSearchResult[]) => void;
  onExportMagnetsTxt?: (results: JackettSearchResult[]) => void;
  onCopySearchLink?: () => Promise<boolean>;
  onSaveSearch?:
    ((name: string, meta?: SavedSearchMetaInput) => void) | undefined;
  existingSavedCollections?: string[] | undefined;
  hasSavedSearchBaseline?: boolean | undefined;
  canMarkSavedSearchSeen?: boolean | undefined;
  unseenKeys?: ReadonlySet<string> | undefined;
  onMarkSavedSearchSeen?: (() => void) | undefined;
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
  onPivotMediaSearch?: ((params: StructuredSearchParams) => void) | undefined;
  hiddenKeys?: ReadonlySet<string> | undefined;
  onHideResult?: ((result: JackettSearchResult) => void) | undefined;
  onHideMany?: ((results: JackettSearchResult[]) => void) | undefined;
  onRestoreHidden?: (() => void) | undefined;
}
