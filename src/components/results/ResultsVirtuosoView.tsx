import {
  type RefObject,
  memo,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";

import { ArrowUp } from "lucide-react";
import type { TableVirtuosoHandle, VirtuosoHandle } from "react-virtuoso";

import { Button } from "@/components/ui/button";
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
import { getResultKey, getRowId } from "@/lib/searchUtils";
import type { JackettSearchResult, RowDensity } from "@/types/search";

import type { CopiedAction } from "./ResultsTableRow";
import {
  DesktopRowAdapter,
  MemoizedVirtuosoList,
  MobileCardAdapter,
  ResultsTableHeaderAdapter,
  RowInteractionProvider,
  type RowInteractionState,
  type TableContext,
} from "./ResultsVirtuosoAdapters";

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
      rowKeys,
      onRowActivate,
    }),
    [onRowActivate, rowKeys]
  );

  const rowInteractionValue = useMemo<RowInteractionState>(
    () => ({
      activeRowIndex,
      selectedKeys,
      copiedAction,
      allVisibleSelected,
      someVisibleSelected,
    }),
    [
      activeRowIndex,
      allVisibleSelected,
      copiedAction,
      selectedKeys,
      someVisibleSelected,
    ]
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
    (index: number, result: JackettSearchResult) => {
      if (!result) return null;
      const rowId = rowKeys[index] ?? getRowId(result);
      const resultKey = getResultKey(result);
      const liveStatus = resolveLiveStatus(result);
      return (
        <DesktopRowAdapter
          result={result}
          rowIndex={index}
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

  const renderMobileItemContent = useCallback(
    (index: number, result: JackettSearchResult) => {
      if (!result) return null;
      const rowId = rowKeys[index] ?? getRowId(result);
      const resultKey = getResultKey(result);
      const liveStatus = resolveLiveStatus(result);
      return (
        <MobileCardAdapter
          result={result}
          rowIndex={index}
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
          onBadgeClick={onBadgeClick}
          onReleaseGroupClick={onReleaseGroupClick}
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
      sendingKeys,
      sentKeys,
      unseenKeys,
    ]
  );

  return (
    <RowInteractionProvider value={rowInteractionValue}>
      <div className="h-[calc(100dvh-260px)] min-h-[460px] relative">
        <MemoizedVirtuosoList
          isMobile={isMobile}
          tableVirtuosoRef={tableVirtuosoRef}
          mobileVirtuosoRef={mobileVirtuosoRef}
          sortedResults={sortedResults}
          tableContext={tableContext}
          handleAtTopStateChange={handleAtTopStateChange}
          computeItemKey={computeItemKey}
          renderTableHeader={renderTableHeader}
          renderDesktopRowContent={renderDesktopRowContent}
          renderMobileItemContent={renderMobileItemContent}
        />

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
    </RowInteractionProvider>
  );
});
