import { type RefObject, memo, useCallback, useContext } from "react";

import { Virtuoso, type VirtuosoHandle } from "react-virtuoso";

import type { LiveStatusBadge } from "@/lib/downloadStatus";
import type {
  PreparedQualityProfileTerms,
  QualityProfile,
} from "@/lib/qualityProfiles";
import { getResultKey, getRowId } from "@/lib/resultNormalizer";
import type { JackettSearchResult } from "@/types/search";

import { ResultsMobileCard } from "./ResultsMobileCard";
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
  rowKeys: string[];
  handleAtTopStateChange: (atTop: boolean) => void;
  computeItemKey: (index: number, result: JackettSearchResult) => string;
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
      <Virtuoso
        ref={mobileVirtuosoRef}
        className="h-full scrollbar-thin scrollbar-thumb-primary/20"
        data={sortedResults}
        overscan={200}
        atTopStateChange={handleAtTopStateChange}
        computeItemKey={computeItemKey}
        itemContent={renderMobileItemContent}
      />
    );
  }
);
