import {
  type ReactNode,
  type RefObject,
  createContext,
  memo,
  useContext,
} from "react";

import {
  type TableComponents,
  TableVirtuoso,
  type TableVirtuosoHandle,
  Virtuoso,
  type VirtuosoHandle,
} from "react-virtuoso";

import type { SortDirection, SortField } from "@/hooks/useUrlSearchState";
import type { LiveStatusBadge } from "@/lib/downloadStatus";
import type {
  PreparedQualityProfileTerms,
  QualityProfile,
} from "@/lib/qualityProfiles";
import { getRowId } from "@/lib/searchUtils";
import type { JackettSearchResult, RowDensity } from "@/types/search";

import { ResultsMobileCard } from "./ResultsMobileCard";
import { ResultsTableHeader } from "./ResultsTableHeader";
import { type CopiedAction, ResultsTableRow } from "./ResultsTableRow";

export interface TableContext {
  rowKeys: string[];
  onRowActivate: (index: number) => void;
}

export interface RowInteractionState {
  activeRowIndex: number | null;
  selectedKeys: Set<string>;
  copiedAction: CopiedAction | null;
  allVisibleSelected: boolean;
  someVisibleSelected: boolean;
}

const EMPTY_SELECTED_KEYS = new Set<string>();

const RowInteractionContext = createContext<RowInteractionState>({
  activeRowIndex: null,
  selectedKeys: EMPTY_SELECTED_KEYS,
  copiedAction: null,
  allVisibleSelected: false,
  someVisibleSelected: false,
});

export function RowInteractionProvider({
  value,
  children,
}: {
  value: RowInteractionState;
  children: ReactNode;
}) {
  return (
    <RowInteractionContext.Provider value={value}>
      {children}
    </RowInteractionContext.Provider>
  );
}

interface ResultsTableHeaderAdapterProps {
  sortField: SortField;
  sortDirection: SortDirection;
  onSort: (field: SortField) => void;
  onToggleSelectAll: () => void;
}

export const ResultsTableHeaderAdapter = memo(
  function ResultsTableHeaderAdapter({
    sortField,
    sortDirection,
    onSort,
    onToggleSelectAll,
  }: ResultsTableHeaderAdapterProps) {
    const { allVisibleSelected, someVisibleSelected } = useContext(
      RowInteractionContext
    );
    return (
      <ResultsTableHeader
        sortField={sortField}
        sortDirection={sortDirection}
        onSort={onSort}
        allSelected={allVisibleSelected}
        someSelected={someVisibleSelected}
        onToggleSelectAll={onToggleSelectAll}
      />
    );
  }
);

interface DesktopRowAdapterProps {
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
  rowDensity: RowDensity;
  onBadgeClick?: ((badge: string, altKey: boolean) => void) | undefined;
  onReleaseGroupClick?: ((group: string, altKey: boolean) => void) | undefined;
  onBlockReleaseGroup?: ((group: string) => void) | undefined;
  onIndexerClick?: ((indexerId: string, altKey: boolean) => void) | undefined;
  onHideResult?: ((result: JackettSearchResult) => void) | undefined;
  isNew: boolean;
  bestMatchProfile: QualityProfile | null;
  preparedProfileTerms?: PreparedQualityProfileTerms | undefined;
}

export const DesktopRowAdapter = memo(function DesktopRowAdapter(
  props: DesktopRowAdapterProps
) {
  const { selectedKeys, copiedAction } = useContext(RowInteractionContext);
  const copiedType =
    copiedAction && copiedAction.id === props.rowId ? copiedAction.type : null;
  const isSelected = selectedKeys.has(props.rowId);

  return (
    <ResultsTableRow
      {...props}
      copiedType={copiedType}
      isSelected={isSelected}
    />
  );
});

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
    const { activeRowIndex, selectedKeys } = useContext(RowInteractionContext);
    const dataIndex = (props as Record<string, unknown>)["data-index"];
    const rowIdx = typeof dataIndex === "number" ? dataIndex : -1;
    const isActive =
      activeRowIndex !== null &&
      activeRowIndex !== undefined &&
      rowIdx === activeRowIndex;
    const rowKey = item
      ? ((rowIdx >= 0 ? context?.rowKeys[rowIdx] : undefined) ?? getRowId(item))
      : "";
    const isSelected = Boolean(rowKey && selectedKeys.has(rowKey));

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

interface MemoizedVirtuosoListProps {
  isMobile: boolean;
  tableVirtuosoRef: RefObject<TableVirtuosoHandle | null>;
  mobileVirtuosoRef: RefObject<VirtuosoHandle | null>;
  sortedResults: JackettSearchResult[];
  tableContext: TableContext;
  handleAtTopStateChange: (atTop: boolean) => void;
  computeItemKey: (index: number, result: JackettSearchResult) => string;
  renderTableHeader: () => ReactNode;
  renderDesktopRowContent: (
    index: number,
    result: JackettSearchResult
  ) => ReactNode;
  renderMobileItemContent: (
    index: number,
    result: JackettSearchResult
  ) => ReactNode;
}

export const MemoizedVirtuosoList = memo(function MemoizedVirtuosoList({
  isMobile,
  tableVirtuosoRef,
  mobileVirtuosoRef,
  sortedResults,
  tableContext,
  handleAtTopStateChange,
  computeItemKey,
  renderTableHeader,
  renderDesktopRowContent,
  renderMobileItemContent,
}: MemoizedVirtuosoListProps) {
  if (!isMobile) {
    return (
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
    );
  }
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
});
