import { type RefObject, Suspense, lazy } from "react";

import type { TableVirtuosoHandle } from "react-virtuoso";

import { CardContent } from "@/components/ui/card";
import { LoadingFallback } from "@/components/ui/loading-fallback";
import type { useControlledResultsFilters } from "@/hooks/useControlledResultsFilters";
import type { useResultsBadgeActions } from "@/hooks/useResultsBadgeActions";
import type { useResultsSelection } from "@/hooks/useResultsSelection";
import type { useResultsTableOverlayState } from "@/hooks/useResultsTableOverlayState";
import type { DownloadSendResponse } from "@/lib/api";
import type { BatchSendOverride } from "@/lib/downloadRouting";
import type { QualityProfile } from "@/lib/qualityProfiles";
import type {
  GroupedDisplayRow,
  QualityTierId,
} from "@/lib/qualityTierGrouping";
import type { JackettSearchResult, QualityPresetId } from "@/types/search";

import { ResultsVirtuosoView } from "./ResultsVirtuosoView";
import type {
  ResultsDownloadsGroup,
  ResultsQualityAndRulesGroup,
  ResultsSavedAndExportGroup,
} from "./types";

const BulkActionBar = lazy(() =>
  import("./BulkActionBar").then((m) => ({
    default: m.BulkActionBar,
  }))
);

const MobileSortBar = lazy(() =>
  import("./MobileSortBar").then((m) => ({
    default: m.MobileSortBar,
  }))
);

const EmptyFilterState = lazy(() =>
  import("@/components/EmptyFilterState").then((m) => ({
    default: m.EmptyFilterState,
  }))
);

export interface ResultsTableContentSectionProps {
  resultsCount: number;
  sortedResults: JackettSearchResult[];
  searchQuery: string;
  selectedIndexerFilterCount: number;
  activeFacetCount: number;
  qualityPreset: QualityPresetId;
  activeQualityProfile: QualityProfile | undefined;
  activeRowIndex: number | null;
  onRowActivate: (index: number) => void;
  filters: ReturnType<typeof useControlledResultsFilters>;
  selection: ReturnType<typeof useResultsSelection>;
  overlays: ReturnType<typeof useResultsTableOverlayState>;
  badgeActions: ReturnType<typeof useResultsBadgeActions>;
  tableVirtuosoRef: RefObject<TableVirtuosoHandle | null>;
  tableContainerRef?: RefObject<HTMLDivElement | null> | undefined;
  compareBtnRef: RefObject<HTMLButtonElement | null>;
  onBulkSendToClient?:
    | ((
        items: JackettSearchResult[],
        batchOverride?: BatchSendOverride
      ) => Promise<DownloadSendResponse | null>)
    | undefined;
  announcePolite: (message: string) => void;
  groupByQuality?: boolean | undefined;
  onToggleGroupByQuality?: (() => void) | undefined;
  groupedDisplayRows?: GroupedDisplayRow[] | undefined;
  onToggleTierCollapse?: ((tier: QualityTierId) => void) | undefined;
  qualityAndRules?: ResultsQualityAndRulesGroup | undefined;
  savedAndExport?: ResultsSavedAndExportGroup | undefined;
  downloads?: ResultsDownloadsGroup | undefined;
}

export function ResultsTableContentSection({
  resultsCount,
  sortedResults,
  searchQuery,
  selectedIndexerFilterCount,
  activeFacetCount,
  qualityPreset,
  activeQualityProfile,
  activeRowIndex,
  onRowActivate,
  filters,
  selection,
  overlays,
  badgeActions,
  tableVirtuosoRef,
  tableContainerRef,
  compareBtnRef,
  onBulkSendToClient,
  announcePolite,
  groupByQuality,
  onToggleGroupByQuality,
  groupedDisplayRows,
  onToggleTierCollapse,
  qualityAndRules,
  savedAndExport,
  downloads,
}: ResultsTableContentSectionProps) {
  return (
    <CardContent ref={tableContainerRef} className="p-0 sm:p-2 sm:pt-0">
      {badgeActions.isMobile && sortedResults.length > 0 && (
        <Suspense
          fallback={
            <LoadingFallback
              message="Loading sort controls..."
              className="px-3 py-2 text-xs text-muted-foreground"
            />
          }
        >
          <MobileSortBar
            allVisibleSelected={selection.allVisibleSelected}
            someVisibleSelected={selection.someVisibleSelected}
            onToggleSelectAll={selection.handleToggleSelectAll}
            sortField={filters.sortField}
            sortDirection={filters.sortDirection}
            onSortSelect={filters.handleSortSelect}
            qualityPreset={qualityPreset}
            onQualityPresetChange={qualityAndRules?.onQualityPresetChange}
            rowDensity={badgeActions.rowDensity}
            onToggleRowDensity={badgeActions.toggleRowDensity}
            groupByQuality={groupByQuality}
            onToggleGroupByQuality={onToggleGroupByQuality}
          />
        </Suspense>
      )}

      {sortedResults.length === 0 ? (
        <Suspense fallback={null}>
          <EmptyFilterState
            totalUnfilteredCount={resultsCount}
            filterText={filters.filterInput}
            selectedIndexerCount={selectedIndexerFilterCount}
            hasFacetFilters={activeFacetCount > 0}
            onClearTextFilter={badgeActions.handleClearTextFilter}
            onClearFacetFilters={badgeActions.handleClearFacetFilters}
            onClearIndexerFilters={badgeActions.handleClearIndexerFilters}
            onClearAllFilters={badgeActions.handleClearAllFilters}
          />
        </Suspense>
      ) : (
        <ResultsVirtuosoView
          isMobile={badgeActions.isMobile}
          sortedResults={sortedResults}
          rowKeys={selection.rowKeys}
          activeRowIndex={activeRowIndex}
          onRowActivate={onRowActivate}
          selectedKeys={selection.selectedKeys}
          allVisibleSelected={selection.allVisibleSelected}
          someVisibleSelected={selection.someVisibleSelected}
          onToggleSelectAll={selection.handleToggleSelectAll}
          onToggleRowSelect={selection.handleToggleRowSelect}
          sortField={filters.sortField}
          sortDirection={filters.sortDirection}
          onSort={filters.handleSort}
          copiedAction={overlays.copiedAction}
          onRowCopy={overlays.handleRowCopy}
          searchQuery={searchQuery}
          deferredFilter={filters.deferredFilter}
          savedKeys={savedAndExport?.savedKeys}
          onToggleSave={savedAndExport?.onToggleSave}
          onInspectDetails={overlays.handleInspectDetails}
          onSendToClient={downloads?.onSendToClient}
          activeClientName={downloads?.activeClientName}
          sendingKeys={downloads?.sendingKeys}
          sentKeys={downloads?.sentKeys}
          liveStatusByHash={downloads?.liveStatusByHash}
          liveBadgeByHash={downloads?.liveBadgeByHash}
          rowDensity={badgeActions.rowDensity}
          onBadgeClick={badgeActions.handleBadgeClick}
          onReleaseGroupClick={badgeActions.handleReleaseGroupClick}
          onBlockReleaseGroup={qualityAndRules?.onBlockReleaseGroup}
          onIndexerClick={badgeActions.handleIndexerClick}
          onHideResult={qualityAndRules?.onHideResult}
          unseenKeys={savedAndExport?.unseenKeys}
          activeQualityProfile={activeQualityProfile}
          groupedDisplayRows={groupedDisplayRows}
          onToggleTierCollapse={onToggleTierCollapse}
          tableVirtuosoRef={tableVirtuosoRef}
        />
      )}

      {selection.selectedVisibleResults.length > 0 && (
        <Suspense fallback={null}>
          <BulkActionBar
            selectedVisibleResults={selection.selectedVisibleResults}
            batchSending={downloads?.batchSending ?? false}
            activeClientName={downloads?.activeClientName}
            downloadRouting={downloads?.downloadRouting}
            compareBtnRef={compareBtnRef}
            onBulkSendToClient={onBulkSendToClient}
            onOpenCompare={overlays.handleOpenCompare}
            onBulkCopyMagnets={savedAndExport?.onBulkCopyMagnets}
            onExportMagnetsTxt={savedAndExport?.onExportMagnetsTxt}
            onSaveMany={savedAndExport?.onSaveMany}
            onHideMany={qualityAndRules?.onHideMany}
            onClearSelection={selection.handleClearSelection}
            announcePolite={announcePolite}
          />
        </Suspense>
      )}
    </CardContent>
  );
}
