import { type RefObject, memo, useCallback, useContext } from "react";

import { ChevronDown } from "lucide-react";
import { Virtuoso, type VirtuosoHandle } from "react-virtuoso";

import type { LiveStatusBadge } from "@/lib/downloadStatus";
import type {
  PreparedQualityProfileTerms,
  QualityProfile,
} from "@/lib/qualityProfiles";
import {
  type GroupedDisplayRow,
  type QualityTierId,
  formatTierSizeRange,
} from "@/lib/qualityTierGrouping";
import { getResultKey, getRowId } from "@/lib/resultNormalizer";
import type { JackettSearchResult } from "@/types/search";

import { ResultsMobileCard } from "./ResultsMobileCard";
import type { DesktopTableItem } from "./ResultsVirtuosoAdapters";
import { RowInteractionContext } from "./rowInteractionContext";

interface MobileCardAdapterProps {
  result: JackettSearchResult;
  rowIndex: number;
  rowId: string;
  onCopy: (type: "magnet" | "source", content: string, id: string) => void;
  searchQuery: string;
  filterQuery: string;
  onToggleSelect: (key: string, index: number, shiftKey: boolean) => void;
  isSaved: boolean;
  onToggleSave?: ((result: JackettSearchResult) => void) | undefined;
  onInspectDetails: (
    result: JackettSearchResult,
    triggerEl: HTMLElement | null
  ) => void;
  onSendToClient?: ((result: JackettSearchResult) => void) | undefined;
  activeClientName?: string | undefined;
  isSendingToClient: boolean;
  isSentToClient: boolean;
  liveStatus: LiveStatusBadge | null;
  onBadgeClick?: ((badge: string, altKey: boolean) => void) | undefined;
  onReleaseGroupClick?: ((group: string, altKey: boolean) => void) | undefined;
  onIndexerClick?: ((indexerId: string, altKey: boolean) => void) | undefined;
  onHideResult?: ((result: JackettSearchResult) => void) | undefined;
  isNew: boolean;
  bestMatchProfile: QualityProfile | null;
  preparedProfileTerms?: PreparedQualityProfileTerms | undefined;
}

export const MobileCardAdapter = memo(function MobileCardAdapter(
  props: MobileCardAdapterProps
) {
  const { selectedKeys, copiedAction } = useContext(RowInteractionContext);
  const copiedType =
    copiedAction && copiedAction.id === props.rowId ? copiedAction.type : null;
  const isSelected = selectedKeys.has(props.rowId);

  return (
    <div className="w-full">
      <ResultsMobileCard
        {...props}
        copiedType={copiedType}
        isSelected={isSelected}
      />
    </div>
  );
});

export interface ResultsMobileVirtuosoListProps {
  mobileVirtuosoRef: RefObject<VirtuosoHandle | null>;
  sortedResults: JackettSearchResult[];
  groupedDisplayRows?: GroupedDisplayRow[] | undefined;
  onToggleTierCollapse?: ((tier: QualityTierId) => void) | undefined;
  rowKeys: string[];
  handleAtTopStateChange: (atTop: boolean) => void;
  computeItemKey: (index: number, item: JackettSearchResult) => string;
  onRowCopy: (type: "magnet" | "source", content: string, id: string) => void;
  searchQuery: string;
  deferredFilter: string;
  onToggleRowSelect: (key: string, index: number, shiftKey: boolean) => void;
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
  resolveLiveStatus: (result: JackettSearchResult) => LiveStatusBadge | null;
  onBadgeClick?: ((badge: string, altKey: boolean) => void) | undefined;
  onReleaseGroupClick?: ((group: string, altKey: boolean) => void) | undefined;
  onIndexerClick?: ((indexerId: string, altKey: boolean) => void) | undefined;
  onHideResult?: ((result: JackettSearchResult) => void) | undefined;
  unseenKeys?: ReadonlySet<string> | undefined;
  bestMatchProfile: QualityProfile | null;
  preparedProfileTerms?: PreparedQualityProfileTerms | undefined;
}

export const ResultsMobileVirtuosoList = memo(
  function ResultsMobileVirtuosoList({
    mobileVirtuosoRef,
    sortedResults,
    groupedDisplayRows,
    onToggleTierCollapse,
    rowKeys,
    handleAtTopStateChange,
    computeItemKey,
    onRowCopy,
    searchQuery,
    deferredFilter,
    onToggleRowSelect,
    savedKeys,
    onToggleSave,
    onInspectDetails,
    onSendToClient,
    activeClientName,
    sendingKeys,
    sentKeys,
    resolveLiveStatus,
    onBadgeClick,
    onReleaseGroupClick,
    onIndexerClick,
    onHideResult,
    unseenKeys,
    bestMatchProfile,
    preparedProfileTerms,
  }: ResultsMobileVirtuosoListProps) {
    const items: DesktopTableItem[] = groupedDisplayRows ?? sortedResults;

    const renderMobileItemContent = useCallback(
      (index: number, item: DesktopTableItem) => {
        if (!item) return null;
        if ("kind" in item && item.kind === "tier-header") {
          const sizeRange = formatTierSizeRange(item.minBytes, item.maxBytes);
          return (
            <button
              type="button"
              aria-expanded={!item.collapsed}
              onClick={() => onToggleTierCollapse?.(item.tier)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-secondary/50 border-b border-control-border text-left"
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <ChevronDown
                  className={`h-3.5 w-3.5 text-muted-foreground shrink-0 transition-transform ${
                    item.collapsed ? "-rotate-90" : ""
                  }`}
                  aria-hidden="true"
                />
                <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                  {item.label}
                </span>
                <span className="text-[11px] font-mono text-muted-foreground">
                  ({item.count})
                </span>
              </span>
              <span className="text-[10px] font-mono text-muted-foreground tabular-nums shrink-0">
                {item.topSeeders} seeds{sizeRange ? ` · ${sizeRange}` : ""}
              </span>
            </button>
          );
        }
        const result = "kind" in item ? item.result : item;
        const effectiveIndex = "kind" in item ? item.resultIndex : index;
        const rowId =
          "kind" in item ? item.rowId : (rowKeys[index] ?? getRowId(result));
        const resultKey = getResultKey(result);
        const liveStatus = resolveLiveStatus(result);
        return (
          <MobileCardAdapter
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
        onToggleTierCollapse,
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
      <Virtuoso
        ref={mobileVirtuosoRef}
        className="h-full scrollbar-thin scrollbar-thumb-primary/20"
        data={items}
        overscan={200}
        atTopStateChange={handleAtTopStateChange}
        computeItemKey={(index, item) =>
          "kind" in item ? item.key : computeItemKey(index, item)
        }
        itemContent={renderMobileItemContent}
      />
    );
  }
);
