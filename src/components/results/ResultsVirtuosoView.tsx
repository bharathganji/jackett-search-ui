import {
  type RefObject,
  Suspense,
  lazy,
  memo,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";

import { ArrowUp, ChevronDown } from "lucide-react";
import type { TableVirtuosoHandle, VirtuosoHandle } from "react-virtuoso";

import { Button } from "@/components/ui/button";
import { LoadingFallback } from "@/components/ui/loading-fallback";
import { useDownloadBadges } from "@/contexts/DownloadsContext";
import type { SortDirection, SortField } from "@/hooks/useUrlSearchState";
import type { DownloadTorrentItem } from "@/lib/api";
import {
  type LiveStatusBadge,
  resolveLiveDownloadStatus,
} from "@/lib/downloadStatus";
import {
  type QualityProfile,
  prepareQualityProfileTerms,
} from "@/lib/qualityProfiles";
import {
  type GroupedDisplayRow,
  type QualityTierId,
  formatTierSizeRange,
} from "@/lib/qualityTierGrouping";
import { getResultKey, getRowId } from "@/lib/resultNormalizer";
import type { JackettSearchResult, RowDensity } from "@/types/search";

import type { CopiedAction } from "./ResultsTableRow";
import {
  DesktopRowAdapter,
  type DesktopTableItem,
  MemoizedDesktopVirtuosoTable,
  ResultsTableHeaderAdapter,
  RowInteractionProvider,
  type TableContext,
} from "./ResultsVirtuosoAdapters";
import {
  ActiveRowIndexContext,
  type RowInteractionState,
} from "./rowInteractionContext";

const ResultsMobileVirtuosoList = lazy(() =>
  import("./ResultsMobileVirtuosoList").then((m) => ({
    default: m.ResultsMobileVirtuosoList,
  }))
);

interface ResultsVirtuosoViewProps {
  isMobile: boolean;
  sortedResults: JackettSearchResult[];
  rowKeys: string[];
  activeRowIndex: number | null;
  onRowActivate: (index: number) => void;
  selectedKeys: Set<string>;
  allVisibleSelected: boolean;
  someVisibleSelected: boolean;
  onToggleSelectAll: () => void;
  onToggleRowSelect: (key: string, index: number, shiftKey: boolean) => void;
  sortField: SortField;
  sortDirection: SortDirection;
  onSort: (field: SortField) => void;
  copiedAction: CopiedAction | null;
  onRowCopy: (type: "magnet" | "source", content: string, id: string) => void;
  searchQuery: string;
  deferredFilter: string;
  savedKeys?: Set<string> | undefined;
  onToggleSave?: ((result: JackettSearchResult) => void) | undefined;
  onInspectDetails: (
    result: JackettSearchResult,
    triggerEl: HTMLElement | null
  ) => void;
  onSendToClient?: ((result: JackettSearchResult) => void) | undefined;
  activeClientName?: string | undefined;
  sendingKeys?: Set<string> | undefined;
  sentKeys?: Set<string> | undefined;
  liveStatusByHash?: ReadonlyMap<string, DownloadTorrentItem> | undefined;
  liveBadgeByHash?: ReadonlyMap<string, LiveStatusBadge> | undefined;
  rowDensity?: RowDensity | undefined;
  onBadgeClick?: ((badge: string, altKey: boolean) => void) | undefined;
  onReleaseGroupClick?: ((group: string, altKey: boolean) => void) | undefined;
  onBlockReleaseGroup?: ((group: string) => void) | undefined;
  onIndexerClick?: ((indexerId: string, altKey: boolean) => void) | undefined;
  onHideResult?: ((result: JackettSearchResult) => void) | undefined;
  unseenKeys?: ReadonlySet<string> | undefined;
  activeQualityProfile?: QualityProfile | undefined;
  groupedDisplayRows?: GroupedDisplayRow[] | undefined;
  onToggleTierCollapse?: ((tier: QualityTierId) => void) | undefined;
  tableVirtuosoRef: RefObject<TableVirtuosoHandle | null>;
}

export const ResultsVirtuosoView = memo(function ResultsVirtuosoView({
  isMobile,
  sortedResults,
  rowKeys,
  activeRowIndex,
  onRowActivate,
  selectedKeys,
  allVisibleSelected,
  someVisibleSelected,
  onToggleSelectAll,
  onToggleRowSelect,
  sortField,
  sortDirection,
  onSort,
  copiedAction,
  onRowCopy,
  searchQuery,
  deferredFilter,
  savedKeys,
  onToggleSave,
  onInspectDetails,
  onSendToClient,
  activeClientName,
  sendingKeys,
  sentKeys,
  liveStatusByHash,
  liveBadgeByHash,
  rowDensity = "comfortable",
  onBadgeClick,
  onReleaseGroupClick,
  onBlockReleaseGroup,
  onIndexerClick,
  onHideResult,
  unseenKeys,
  activeQualityProfile,
  groupedDisplayRows,
  onToggleTierCollapse,
  tableVirtuosoRef,
}: ResultsVirtuosoViewProps) {
  const [showScrollTop, setShowScrollTop] = useState(false);
  const mobileVirtuosoRef = useRef<VirtuosoHandle>(null);

  const bestMatchProfile =
    sortField === "BestMatch" ? (activeQualityProfile ?? null) : null;
  const preparedProfileTerms = useMemo(
    () =>
      bestMatchProfile
        ? prepareQualityProfileTerms(bestMatchProfile)
        : undefined,
    [bestMatchProfile]
  );

  const scrollToTop = useCallback(() => {
    const activeRef = isMobile
      ? mobileVirtuosoRef.current
      : tableVirtuosoRef.current;
    activeRef?.scrollToIndex({ index: 0, behavior: "smooth" });
  }, [isMobile, tableVirtuosoRef]);

  const handleAtTopStateChange = useCallback((atTop: boolean) => {
    setShowScrollTop(!atTop);
  }, []);

  const desktopItems: DesktopTableItem[] = groupedDisplayRows ?? sortedResults;

  const computeItemKey = useCallback(
    (index: number, item: DesktopTableItem) => {
      if ("kind" in item) return item.key;
      return rowKeys[index] ?? getRowId(item);
    },
    [rowKeys]
  );

  const tableContext = useMemo<TableContext>(
    () => ({
      rowKeys,
      onRowActivate,
    }),
    [onRowActivate, rowKeys]
  );

  const rowInteractionValue = useMemo<RowInteractionState>(
    () => ({
      selectedKeys,
      copiedAction,
      allVisibleSelected,
      someVisibleSelected,
    }),
    [allVisibleSelected, copiedAction, selectedKeys, someVisibleSelected]
  );

  const renderTableHeader = useCallback(
    () => (
      <ResultsTableHeaderAdapter
        sortField={sortField}
        sortDirection={sortDirection}
        onSort={onSort}
        onToggleSelectAll={onToggleSelectAll}
      />
    ),
    [onSort, onToggleSelectAll, sortDirection, sortField]
  );

  const contextBadges = useDownloadBadges();
  const effectiveLiveBadgeByHash =
    liveBadgeByHash ?? contextBadges?.liveBadgeByHash;
  const fallbackLiveStatusByHash = effectiveLiveBadgeByHash
    ? undefined
    : liveStatusByHash;

  const resolveLiveStatus = useCallback(
    (result: JackettSearchResult): LiveStatusBadge | null =>
      resolveLiveDownloadStatus(
        result,
        effectiveLiveBadgeByHash,
        fallbackLiveStatusByHash
      ),
    [effectiveLiveBadgeByHash, fallbackLiveStatusByHash]
  );

  const renderDesktopRowContent = useCallback(
    (index: number, item: DesktopTableItem) => {
      if (!item) return null;
      if ("kind" in item && item.kind === "tier-header") {
        const sizeRange = formatTierSizeRange(item.minBytes, item.maxBytes);
        return (
          <td colSpan={6} className="p-0">
            <button
              type="button"
              aria-expanded={!item.collapsed}
              onClick={() => onToggleTierCollapse?.(item.tier)}
              className="w-full flex items-center justify-between gap-3 px-4 py-2 text-left hover:bg-secondary/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <ChevronDown
                  className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform ${
                    item.collapsed ? "-rotate-90" : ""
                  }`}
                  aria-hidden="true"
                />
                <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                  {item.label}
                </span>
                <span className="rounded-full bg-background/80 border border-border px-2 py-0.5 text-[11px] font-mono font-semibold text-muted-foreground tabular-nums">
                  {item.count} {item.count === 1 ? "result" : "results"}
                </span>
              </span>
              <span className="inline-flex items-center gap-3 text-[11px] font-mono text-muted-foreground tabular-nums shrink-0">
                <span>Top: {item.topSeeders.toLocaleString()} seeds</span>
                {sizeRange && <span>{sizeRange}</span>}
              </span>
            </button>
          </td>
        );
      }
      const result = "kind" in item ? item.result : item;
      const effectiveIndex = "kind" in item ? item.resultIndex : index;
      const rowId =
        "kind" in item ? item.rowId : (rowKeys[index] ?? getRowId(result));
      const resultKey = getResultKey(result);
      const liveStatus = resolveLiveStatus(result);
      return (
        <DesktopRowAdapter
          result={result}
          rowIndex={effectiveIndex}
          rowId={rowId}
          onCopy={onRowCopy}
          searchQuery={searchQuery}
          filterQuery={deferredFilter}
          onToggleSelect={onToggleRowSelect}
          isSaved={savedKeys?.has(resultKey) ?? false}
          onToggleSave={onToggleSave}
          onInspectDetails={onInspectDetails}
          onSendToClient={onSendToClient}
          activeClientName={activeClientName}
          isSendingToClient={sendingKeys?.has(resultKey) ?? false}
          isSentToClient={sentKeys?.has(resultKey) ?? false}
          liveStatus={liveStatus}
          rowDensity={rowDensity}
          onBadgeClick={onBadgeClick}
          onReleaseGroupClick={onReleaseGroupClick}
          onBlockReleaseGroup={onBlockReleaseGroup}
          onIndexerClick={onIndexerClick}
          onHideResult={onHideResult}
          isNew={unseenKeys?.has(resultKey) ?? false}
          bestMatchProfile={bestMatchProfile}
          preparedProfileTerms={preparedProfileTerms}
        />
      );
    },
    [
      activeClientName,
      bestMatchProfile,
      deferredFilter,
      onBadgeClick,
      onBlockReleaseGroup,
      onHideResult,
      onIndexerClick,
      onInspectDetails,
      onReleaseGroupClick,
      onRowCopy,
      onSendToClient,
      onToggleRowSelect,
      onToggleSave,
      onToggleTierCollapse,
      preparedProfileTerms,
      resolveLiveStatus,
      rowDensity,
      rowKeys,
      savedKeys,
      searchQuery,
      sendingKeys,
      sentKeys,
      unseenKeys,
    ]
  );

  return (
    <RowInteractionProvider value={rowInteractionValue}>
      <ActiveRowIndexContext.Provider value={activeRowIndex}>
        <div className="h-[calc(100dvh-260px)] min-h-[460px] flex flex-col">
          <div className="flex-1 min-h-0">
            {!isMobile ? (
              <MemoizedDesktopVirtuosoTable
                tableVirtuosoRef={tableVirtuosoRef}
                sortedResults={desktopItems}
                tableContext={tableContext}
                handleAtTopStateChange={handleAtTopStateChange}
                computeItemKey={computeItemKey}
                renderTableHeader={renderTableHeader}
                renderDesktopRowContent={renderDesktopRowContent}
              />
            ) : (
              <Suspense
                fallback={
                  <LoadingFallback
                    message="Loading results list..."
                    className="p-4 text-center text-xs text-muted-foreground"
                  />
                }
              >
                <ResultsMobileVirtuosoList
                  mobileVirtuosoRef={mobileVirtuosoRef}
                  sortedResults={sortedResults}
                  groupedDisplayRows={groupedDisplayRows}
                  onToggleTierCollapse={onToggleTierCollapse}
                  rowKeys={rowKeys}
                  handleAtTopStateChange={handleAtTopStateChange}
                  computeItemKey={computeItemKey}
                  onRowCopy={onRowCopy}
                  searchQuery={searchQuery}
                  deferredFilter={deferredFilter}
                  onToggleRowSelect={onToggleRowSelect}
                  savedKeys={savedKeys}
                  onToggleSave={onToggleSave}
                  onInspectDetails={onInspectDetails}
                  onSendToClient={onSendToClient}
                  activeClientName={activeClientName}
                  sendingKeys={sendingKeys}
                  sentKeys={sentKeys}
                  resolveLiveStatus={resolveLiveStatus}
                  onBadgeClick={onBadgeClick}
                  onReleaseGroupClick={onReleaseGroupClick}
                  onIndexerClick={onIndexerClick}
                  onHideResult={onHideResult}
                  unseenKeys={unseenKeys}
                  bestMatchProfile={bestMatchProfile}
                  preparedProfileTerms={preparedProfileTerms}
                />
              </Suspense>
            )}
          </div>

          {showScrollTop && (
            <div className="flex justify-end px-3 py-1.5 border-t border-border/60 bg-background/95 shrink-0">
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={scrollToTop}
                aria-label="Scroll back to top"
                className="shadow-sm rounded-full flex items-center gap-1.5 px-3.5 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground animate-in fade-in duration-200"
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs font-semibold">Top</span>
              </Button>
            </div>
          )}
        </div>
      </ActiveRowIndexContext.Provider>
    </RowInteractionProvider>
  );
});
