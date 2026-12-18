import type { SortDirection, SortField } from "@/hooks/useUrlSearchState";
import type { DownloadSendResponse, DownloadTorrentItem } from "@/lib/api";
import type { LiveStatusBadge } from "@/lib/downloadStatus";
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
  onSaveSearch?: ((name: string) => void) | undefined;
  onSendToClient?: ((result: JackettSearchResult) => void) | undefined;
  onBulkSendToClient?:
    | ((
        results: JackettSearchResult[]
      ) => Promise<DownloadSendResponse | null> | void)
    | undefined;
  activeClientName?: string | undefined;
  sendingKeys?: Set<string> | undefined;
  sentKeys?: Set<string> | undefined;
  liveStatusByHash?: ReadonlyMap<string, DownloadTorrentItem> | undefined;
  liveBadgeByHash?: ReadonlyMap<string, LiveStatusBadge> | undefined;
  batchSending?: boolean | undefined;
  onPivotMediaSearch?: ((params: StructuredSearchParams) => void) | undefined;
  hiddenKeys?: ReadonlySet<string> | undefined;
  onHideResult?: ((result: JackettSearchResult) => void) | undefined;
  onHideMany?: ((results: JackettSearchResult[]) => void) | undefined;
  onRestoreHidden?: (() => void) | undefined;
}
