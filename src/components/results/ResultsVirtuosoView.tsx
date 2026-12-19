import { type RefObject, useCallback, useMemo, useRef, useState } from "react";

import { ArrowUp } from "lucide-react";
import {
  type TableComponents,
  TableVirtuoso,
  type TableVirtuosoHandle,
  Virtuoso,
  type VirtuosoHandle,
} from "react-virtuoso";

import { Button } from "@/components/ui/button";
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
import { getResultKey, getRowId } from "@/lib/searchUtils";
import type { JackettSearchResult, RowDensity } from "@/types/search";

import { ResultsMobileCard } from "./ResultsMobileCard";
import { ResultsTableHeader } from "./ResultsTableHeader";
import { type CopiedAction, ResultsTableRow } from "./ResultsTableRow";

interface TableContext {
  activeRowIndex: number | null;
  selectedKeys: Set<string>;
  rowKeys: string[];
  onRowActivate: (index: number) => void;
}

const TABLE_COMPONENTS: TableComponents<JackettSearchResult, TableContext> = {
  Table: ({ style, ...props }) => (
    <table
      {...props}
      style={style}
      aria-label="Search results"
      className="table-fixed w-full border-collapse"
    />
  ),
  TableHead: ({ style, ...props }) => (
    <thead {...props} style={style} className="bg-secondary z-10" />
  ),
  TableRow: ({ item, context, ...props }) => {
    const dataIndex = (props as Record<string, unknown>)["data-index"];
    const rowIdx = typeof dataIndex === "number" ? dataIndex : -1;
    const isActive =
      context?.activeRowIndex !== null &&
      context?.activeRowIndex !== undefined &&
      rowIdx === context.activeRowIndex;
    const rowKey = item
      ? ((rowIdx >= 0 ? context?.rowKeys[rowIdx] : undefined) ?? getRowId(item))
      : "";
    const isSelected = Boolean(rowKey && context?.selectedKeys.has(rowKey));

    return (
      <tr
        {...props}
        data-result-row-index={rowIdx >= 0 ? rowIdx : undefined}
        tabIndex={isActive ? 0 : -1}
        onMouseDown={() => {
          if (rowIdx >= 0) {
            context?.onRowActivate(rowIdx);
          }
        }}
        className={`border-b border-border/50 text-sm transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
          isActive
            ? "bg-primary/10 border-l-4 border-l-primary"
            : isSelected
              ? "bg-primary/5 hover:bg-primary/10"
              : "hover:bg-muted/50"
        }`}
      />
    );
  },
};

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
  tableVirtuosoRef: RefObject<TableVirtuosoHandle | null>;
}

export function ResultsVirtuosoView({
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

  const computeItemKey = useCallback(
    (index: number, result: JackettSearchResult) =>
      rowKeys[index] ?? getRowId(result),
    [rowKeys]
  );

  const tableContext = useMemo<TableContext>(
    () => ({
      activeRowIndex,
      selectedKeys,
      rowKeys,
      onRowActivate,
    }),
    [activeRowIndex, onRowActivate, rowKeys, selectedKeys]
  );

  const renderTableHeader = useCallback(
    () => (
      <ResultsTableHeader
        sortField={sortField}
        sortDirection={sortDirection}
        onSort={onSort}
        allSelected={allVisibleSelected}
        someSelected={someVisibleSelected}
        onToggleSelectAll={onToggleSelectAll}
      />
    ),
    [
      allVisibleSelected,
      onSort,
      onToggleSelectAll,
      someVisibleSelected,
      sortDirection,
      sortField,
    ]
  );

  const fallbackLiveStatusByHash = liveBadgeByHash
    ? undefined
    : liveStatusByHash;

  const resolveLiveStatus = useCallback(
    (result: JackettSearchResult): LiveStatusBadge | null =>
      resolveLiveDownloadStatus(
        result,
        liveBadgeByHash,
        fallbackLiveStatusByHash
      ),
    [fallbackLiveStatusByHash, liveBadgeByHash]
  );

  const renderDesktopRowContent = useCallback(
    (index: number, result: JackettSearchResult) => {
      if (!result) return null;
      const rowId = rowKeys[index] ?? getRowId(result);
      const resultKey = getResultKey(result);
      const copiedType =
        copiedAction && copiedAction.id === rowId ? copiedAction.type : null;
      const liveStatus = resolveLiveStatus(result);
      return (
        <ResultsTableRow
          result={result}
          rowIndex={index}
          rowId={rowId}
          copiedType={copiedType}
          onCopy={onRowCopy}
          searchQuery={searchQuery}
          filterQuery={deferredFilter}
          isSelected={selectedKeys.has(rowId)}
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
      copiedAction,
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
      preparedProfileTerms,
      resolveLiveStatus,
      rowDensity,
      rowKeys,
      savedKeys,
      searchQuery,
      selectedKeys,
      sendingKeys,
      sentKeys,
      unseenKeys,
    ]
  );

  const renderMobileItemContent = useCallback(
    (index: number, result: JackettSearchResult) => {
      if (!result) return null;
      const rowId = rowKeys[index] ?? getRowId(result);
      const resultKey = getResultKey(result);
      const copiedType =
        copiedAction && copiedAction.id === rowId ? copiedAction.type : null;
      const liveStatus = resolveLiveStatus(result);
      return (
        <div className="w-full">
          <ResultsMobileCard
            result={result}
            rowIndex={index}
            rowId={rowId}
            copiedType={copiedType}
            onCopy={onRowCopy}
            searchQuery={searchQuery}
            filterQuery={deferredFilter}
            isSelected={selectedKeys.has(rowId)}
            onToggleSelect={onToggleRowSelect}
            isSaved={savedKeys?.has(resultKey) ?? false}
            onToggleSave={onToggleSave}
            onInspectDetails={onInspectDetails}
            onSendToClient={onSendToClient}
            activeClientName={activeClientName}
            isSendingToClient={sendingKeys?.has(resultKey) ?? false}
            isSentToClient={sentKeys?.has(resultKey) ?? false}
            liveStatus={liveStatus}
            onBadgeClick={onBadgeClick}
            onReleaseGroupClick={onReleaseGroupClick}
            onIndexerClick={onIndexerClick}
            onHideResult={onHideResult}
            isNew={unseenKeys?.has(resultKey) ?? false}
            bestMatchProfile={bestMatchProfile}
            preparedProfileTerms={preparedProfileTerms}
          />
        </div>
      );
    },
    [
      activeClientName,
      bestMatchProfile,
      copiedAction,
      deferredFilter,
      onBadgeClick,
      onHideResult,
      onIndexerClick,
      onInspectDetails,
      onReleaseGroupClick,
      onRowCopy,
      onSendToClient,
      onToggleRowSelect,
      onToggleSave,
      preparedProfileTerms,
      resolveLiveStatus,
      rowKeys,
      savedKeys,
      searchQuery,
      selectedKeys,
      sendingKeys,
      sentKeys,
      unseenKeys,
    ]
  );

  return (
    <div className="h-[calc(100dvh-260px)] min-h-[460px] relative">
      {!isMobile ? (
        <TableVirtuoso
          ref={tableVirtuosoRef}
          className="h-full scrollbar-thin scrollbar-thumb-primary/20"
          data={sortedResults}
          context={tableContext}
          overscan={200}
          atTopStateChange={handleAtTopStateChange}
          computeItemKey={computeItemKey}
          fixedHeaderContent={renderTableHeader}
          components={TABLE_COMPONENTS}
          itemContent={renderDesktopRowContent}
        />
      ) : (
        <Virtuoso
          ref={mobileVirtuosoRef}
          className="h-full scrollbar-thin scrollbar-thumb-primary/20"
          data={sortedResults}
          overscan={200}
          atTopStateChange={handleAtTopStateChange}
          computeItemKey={computeItemKey}
          itemContent={renderMobileItemContent}
        />
      )}

      {showScrollTop && (
        <Button
          type="button"
          variant="default"
          size="sm"
          onClick={scrollToTop}
          aria-label="Scroll back to top"
          className="absolute bottom-4 right-4 z-20 shadow-lg rounded-full flex items-center gap-1.5 px-3.5 py-2 bg-primary/95 hover:bg-primary text-primary-foreground backdrop-blur-sm animate-in fade-in slide-in-from-bottom-2 duration-200"
        >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
          <span className="text-xs font-semibold">Top</span>
        </Button>
      )}
    </div>
  );
}
