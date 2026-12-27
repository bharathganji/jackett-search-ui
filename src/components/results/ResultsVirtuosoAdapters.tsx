import {
  type ComponentPropsWithoutRef,
  type ReactNode,
  type RefObject,
  createContext,
  forwardRef,
  memo,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  type TableComponents,
  TableVirtuoso,
  type TableVirtuosoHandle,
} from "react-virtuoso";

import type { SortDirection, SortField } from "@/hooks/useUrlSearchState";
import type { LiveStatusBadge } from "@/lib/downloadStatus";
import type {
  PreparedQualityProfileTerms,
  QualityProfile,
} from "@/lib/qualityProfiles";
import type { GroupedDisplayRow } from "@/lib/qualityTierGrouping";
import { getRowId } from "@/lib/resultNormalizer";
import type { JackettSearchResult, RowDensity } from "@/types/search";

import { ResultsTableHeader } from "./ResultsTableHeader";
import { ResultsTableRow } from "./ResultsTableRow";
import {
  ActiveRowIndexContext,
  RowInteractionContext,
  type RowInteractionState,
} from "./rowInteractionContext";

export type DesktopTableItem = JackettSearchResult | GroupedDisplayRow;

function isGroupedDisplayRow(
  item: DesktopTableItem
): item is GroupedDisplayRow {
  return (
    "kind" in item && (item.kind === "tier-header" || item.kind === "result")
  );
}

export interface TableContext {
  rowKeys: string[];
  onRowActivate: (index: number) => void;
}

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

const TableHeadMeasureContext = createContext<
  ((el: HTMLTableSectionElement | null) => void) | null
>(null);

const TableHeadWithMeasure = forwardRef<
  HTMLTableSectionElement,
  ComponentPropsWithoutRef<"thead">
>(function TableHeadWithMeasure({ style, ...props }, ref) {
  const setHeaderEl = useContext(TableHeadMeasureContext);
  const mergedRef = useCallback(
    (node: HTMLTableSectionElement | null) => {
      setHeaderEl?.(node);
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    },
    [ref, setHeaderEl]
  );
  return (
    <thead
      {...props}
      ref={mergedRef}
      style={style}
      className="bg-secondary z-10"
    />
  );
});

const TABLE_COMPONENTS: TableComponents<DesktopTableItem, TableContext> = {
  Table: ({ style, ...props }) => (
    <table
      {...props}
      style={style}
      aria-label="Search results"
      className="table-fixed w-full border-collapse"
    />
  ),
  TableHead: TableHeadWithMeasure,
  TableRow: ({ item, context, ...props }) => {
    const activeRowIndex = useContext(ActiveRowIndexContext);
    const { selectedKeys } = useContext(RowInteractionContext);

    if (item && isGroupedDisplayRow(item) && item.kind === "tier-header") {
      return (
        <tr
          {...props}
          data-quality-tier={item.tier}
          className="border-b border-border/70 bg-secondary/40"
        />
      );
    }

    const dataIndex = (props as Record<string, unknown>)["data-index"];
    const fallbackIdx = typeof dataIndex === "number" ? dataIndex : -1;
    const rowIdx =
      item && isGroupedDisplayRow(item) ? item.resultIndex : fallbackIdx;
    const isActive =
      activeRowIndex !== null &&
      activeRowIndex !== undefined &&
      rowIdx === activeRowIndex;
    const rowKey = item
      ? isGroupedDisplayRow(item)
        ? item.rowId
        : ((rowIdx >= 0 ? context?.rowKeys[rowIdx] : undefined) ??
          getRowId(item))
      : "";
    const isSelected = Boolean(rowKey && selectedKeys.has(rowKey));

    return (
      <tr
        {...props}
        data-result-row-index={rowIdx >= 0 ? rowIdx : undefined}
        tabIndex={
          isActive || (activeRowIndex === null && rowIdx === 0) ? 0 : -1
        }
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

interface MemoizedDesktopVirtuosoTableProps {
  tableVirtuosoRef: RefObject<TableVirtuosoHandle | null>;
  sortedResults: DesktopTableItem[];
  tableContext: TableContext;
  handleAtTopStateChange: (atTop: boolean) => void;
  computeItemKey: (index: number, item: DesktopTableItem) => string;
  renderTableHeader: () => ReactNode;
  renderDesktopRowContent: (index: number, item: DesktopTableItem) => ReactNode;
}

export const MemoizedDesktopVirtuosoTable = memo(
  function MemoizedDesktopVirtuosoTable({
    tableVirtuosoRef,
    sortedResults,
    tableContext,
    handleAtTopStateChange,
    computeItemKey,
    renderTableHeader,
    renderDesktopRowContent,
  }: MemoizedDesktopVirtuosoTableProps) {
    const [headerHeight, setHeaderHeight] = useState<number | null>(null);
    const observerRef = useRef<ResizeObserver | null>(null);

    const setHeaderEl = useCallback((el: HTMLTableSectionElement | null) => {
      if (observerRef.current) {
        observerRef.current.disconnect();
        observerRef.current = null;
      }
      if (!el) return;

      const measure = () => {
        const rectHeight = el.getBoundingClientRect().height;
        const nextHeight =
          rectHeight > 0 ? Math.ceil(rectHeight) : el.offsetHeight;
        if (nextHeight > 0) {
          setHeaderHeight(nextHeight);
        }
      };

      measure();

      if (typeof ResizeObserver !== "undefined") {
        const observer = new ResizeObserver(() => {
          measure();
        });
        observer.observe(el);
        observerRef.current = observer;
      }
    }, []);

    useEffect(() => {
      return () => {
        observerRef.current?.disconnect();
        observerRef.current = null;
      };
    }, []);

    const scrollPaddingTop = `${headerHeight !== null ? headerHeight + 8 : 56}px`;

    return (
      <TableHeadMeasureContext.Provider value={setHeaderEl}>
        <TableVirtuoso
          ref={tableVirtuosoRef}
          style={{ scrollPaddingTop }}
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
      </TableHeadMeasureContext.Provider>
    );
  }
);
