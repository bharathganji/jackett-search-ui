import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  ArrowUp,
  Bookmark,
  Check,
  Copy,
  Download,
  Keyboard,
  Link2,
  Loader2,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  type TableComponents,
  TableVirtuoso,
  type TableVirtuosoHandle,
  Virtuoso,
  type VirtuosoHandle,
} from "react-virtuoso";

import {
  MobileSortModal,
  type SortOption,
} from "@/components/ui/MobileSortModal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SectionHeading } from "@/components/ui/section-heading";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import type { SortDirection, SortField } from "@/hooks/useUrlSearchState";
import {
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getResultKey,
  getRowId,
  hasActiveFacetFilters,
} from "@/lib/searchUtils";
import { getSafeUrl } from "@/lib/utils";
import {
  DEFAULT_FACET_FILTERS,
  type JackettSearchResult,
  type SizePreset,
  type StructuredFacetFilters,
} from "@/types/search";

import { useFilteredResults } from "../hooks/useFilteredResults";
import { EmptyFilterState } from "./EmptyFilterState";
import { ResultsMobileCard } from "./results/ResultsMobileCard";
import { ResultsTableHeader } from "./results/ResultsTableHeader";
import { type CopiedAction, ResultsTableRow } from "./results/ResultsTableRow";

const KeyboardShortcutsModal = lazy(() =>
  import("./KeyboardShortcutsModal").then((m) => ({
    default: m.KeyboardShortcutsModal,
  }))
);

const TorrentDetailsDrawer = lazy(() =>
  import("./TorrentDetailsDrawer").then((m) => ({
    default: m.TorrentDetailsDrawer,
  }))
);

interface ResultsTableProps {
  results: JackettSearchResult[];
  onCopy: (type: "magnet" | "source" | "infohash", content: string) => void;
  selectedIndexerFilters: string[];
  searchQuery: string;
  onClearIndexerFilters: () => void;
  isStreaming?: boolean;
  // Controlled URL-synced state (optional for standalone/test usage)
  filterInput?: string;
  onFilterInputChange?: (value: string) => void;
  sortField?: SortField;
  sortDirection?: SortDirection;
  onSortChange?: (field: SortField, direction: SortDirection) => void;
  facetFilters?: StructuredFacetFilters;
  onFacetFiltersChange?: (
    updater:
      | StructuredFacetFilters
      | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
  ) => void;
  // Batch & Bookmark actions
  savedKeys?: Set<string>;
  onToggleSave?: (result: JackettSearchResult) => void;
  onSaveMany?: (results: JackettSearchResult[]) => number;
  onBulkCopyMagnets?: (results: JackettSearchResult[]) => void;
  onExportMagnetsTxt?: (results: JackettSearchResult[]) => void;
  onCopySearchLink?: () => Promise<boolean>;
}

const MOBILE_SORT_OPTIONS: SortOption[] = [
  { key: "Seeders", label: "Seeds" },
  { key: "Size", label: "Size" },
  { key: "Title", label: "Title" },
  { key: "Relevance", label: "Relevance" },
  { key: "PublishDate", label: "Age" },
];

const MIN_SEEDER_PRESETS = [5, 20, 50] as const;
const SIZE_PRESETS: Array<{ key: SizePreset; label: string }> = [
  { key: "lt2", label: "< 2 GB" },
  { key: "2to10", label: "2-10 GB" },
  { key: "gt10", label: "10+ GB" },
];
const QUALITY_CHIPS = ["2160p", "1080p", "720p"] as const;
const CODEC_CHIPS = ["HEVC", "x264", "REMUX"] as const;

function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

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
        aria-selected={isActive ? "true" : undefined}
        onMouseDown={() => {
          if (rowIdx >= 0) {
            context?.onRowActivate(rowIdx);
          }
        }}
        className={`border-b border-border/50 text-sm transition-colors group ${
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

export const ResultsTable = memo(function ResultsTable({
  results,
  onCopy,
  selectedIndexerFilters,
  searchQuery,
  onClearIndexerFilters,
  isStreaming = false,
  filterInput: controlledFilterInput,
  onFilterInputChange,
  sortField: controlledSortField,
  sortDirection: controlledSortDirection,
  onSortChange,
  facetFilters: controlledFacets,
  onFacetFiltersChange,
  savedKeys,
  onToggleSave,
  onSaveMany,
  onBulkCopyMagnets,
  onExportMagnetsTxt,
  onCopySearchLink,
}: ResultsTableProps) {
  const headingId = useId();
  const { announcePolite } = useAnnouncer();

  // --- UI & Filter State (controlled or local fallback) ---
  const [localFilterInput, setLocalFilterInput] = useState("");
  const filterInput =
    controlledFilterInput !== undefined
      ? controlledFilterInput
      : localFilterInput;
  const setFilterInput = useCallback(
    (next: string) => {
      if (onFilterInputChange) {
        onFilterInputChange(next);
      } else {
        setLocalFilterInput(next);
      }
    },
    [onFilterInputChange]
  );

  const deferredFilter = useDeferredValue(filterInput);
  const isFiltering = filterInput !== deferredFilter;

  const [localSort, setLocalSort] = useState<{
    field: SortField;
    direction: SortDirection;
  }>({ field: "Seeders", direction: "desc" });
  const sortField = controlledSortField ?? localSort.field;
  const sortDirection = controlledSortDirection ?? localSort.direction;

  const [localFacets, setLocalFacets] = useState<StructuredFacetFilters>(
    DEFAULT_FACET_FILTERS
  );
  const facets = controlledFacets ?? localFacets;
  const setFacets = useCallback(
    (
      updater:
        | StructuredFacetFilters
        | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
    ) => {
      if (onFacetFiltersChange) {
        onFacetFiltersChange(updater);
      } else {
        setLocalFacets(updater);
      }
    },
    [onFacetFiltersChange]
  );

  // Batch Selection State
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const lastSelectedIndexRef = useRef<number | null>(null);

  // Roving Active Row & Modals/Drawers State
  const [activeRowIndex, setActiveRowIndex] = useState<number | null>(null);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [inspectedResult, setInspectedResult] =
    useState<JackettSearchResult | null>(null);
  const [drawerRestoreEl, setDrawerRestoreEl] = useState<HTMLElement | null>(
    null
  );
  const [shortcutsRestoreEl, setShortcutsRestoreEl] =
    useState<HTMLElement | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  // Viewport & Scroll State
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );
  const [showScrollTop, setShowScrollTop] = useState(false);
  const tableVirtuosoRef = useRef<TableVirtuosoHandle>(null);
  const mobileVirtuosoRef = useRef<VirtuosoHandle>(null);
  const filterInputRef = useRef<HTMLInputElement>(null);
  const shortcutsBtnRef = useRef<HTMLButtonElement>(null);

  // Micro-interaction: Granular copied state
  const [copiedAction, setCopiedAction] = useState<CopiedAction | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const linkCopyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const announceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevStreamingRef = useRef(isStreaming);
  const hasMountedRef = useRef(false);

  // Reset batch selection & active row when searchQuery changes
  useEffect(() => {
    setSelectedKeys(new Set());
    lastSelectedIndexRef.current = null;
    setActiveRowIndex(null);
  }, [searchQuery]);

  const handleRowCopy = useCallback(
    (type: "magnet" | "source", content: string, id: string) => {
      onCopy(type, content);
      setCopiedAction({ id, type });
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopiedAction(null);
      }, 1400);
    },
    [onCopy]
  );

  // Filtered & Sorted Full Dataset Virtualization
  const { sortedResults, totalResults, availableYears, hasFreeleech } =
    useFilteredResults({
      results,
      filter: deferredFilter,
      searchQuery,
      selectedIndexerFilters,
      sortField,
      sortDirection,
      facets,
    });

  const hasPublishDates = useMemo(
    () => results.some((r) => Boolean(r.PublishDate)),
    [results]
  );

  const hasFacets = hasActiveFacetFilters(facets);
  const isAnyFilterActive =
    filterInput.trim().length > 0 ||
    selectedIndexerFilters.length > 0 ||
    hasFacets;

  // Keep activeRowIndex valid when sortedResults shrinks
  useEffect(() => {
    setActiveRowIndex((prev) => {
      if (prev === null) return null;
      if (sortedResults.length === 0) return null;
      if (prev >= sortedResults.length) return sortedResults.length - 1;
      return prev;
    });
  }, [sortedResults.length]);

  // Occurrence-indexed per-row keys (namespaced by IndexerId so cross-indexer
  // duplicates have distinct keys, and same-indexer duplicates get deterministic
  // occurrence suffixes without depending on virtualized list index).
  const rowKeys = useMemo(() => {
    const counts = new Map<string, number>();
    return sortedResults.map((r) => {
      const base = getRowId(r);
      const count = counts.get(base) ?? 0;
      counts.set(base, count + 1);
      return count === 0 ? base : `${base}#${count}`;
    });
  }, [sortedResults]);

  const visibleKeys = rowKeys;

  const selectedVisibleResults = useMemo(
    () =>
      sortedResults.filter((_, index) => {
        const key = rowKeys[index];
        return key !== undefined && selectedKeys.has(key);
      }),
    [sortedResults, rowKeys, selectedKeys]
  );

  const selectedVisibleCount = selectedVisibleResults.length;
  const allVisibleSelected =
    sortedResults.length > 0 && selectedVisibleCount === sortedResults.length;
  const someVisibleSelected =
    selectedVisibleCount > 0 && selectedVisibleCount < sortedResults.length;

  const handleToggleSelectAll = useCallback(() => {
    if (allVisibleSelected) {
      setSelectedKeys((prev) => {
        const next = new Set(prev);
        for (const k of visibleKeys) next.delete(k);
        return next;
      });
      announcePolite("Cleared row selection");
    } else {
      setSelectedKeys((prev) => {
        const next = new Set(prev);
        for (const k of visibleKeys) next.add(k);
        return next;
      });
      announcePolite(
        `Selected ${visibleKeys.length} visible result${visibleKeys.length === 1 ? "" : "s"}`
      );
    }
  }, [allVisibleSelected, announcePolite, visibleKeys]);

  const handleToggleRowSelect = useCallback(
    (key: string, index: number, shiftKey: boolean) => {
      setSelectedKeys((prev) => {
        const next = new Set(prev);
        if (
          shiftKey &&
          lastSelectedIndexRef.current !== null &&
          lastSelectedIndexRef.current >= 0 &&
          lastSelectedIndexRef.current < visibleKeys.length
        ) {
          const start = Math.min(lastSelectedIndexRef.current, index);
          const end = Math.max(lastSelectedIndexRef.current, index);
          const shouldSelect = !prev.has(key);
          for (let i = start; i <= end; i++) {
            const k = visibleKeys[i];
            if (k) {
              if (shouldSelect) next.add(k);
              else next.delete(k);
            }
          }
        } else {
          if (next.has(key)) next.delete(key);
          else next.add(key);
        }
        return next;
      });
      lastSelectedIndexRef.current = index;
    },
    [visibleKeys]
  );

  const handleClearSelection = useCallback(() => {
    setSelectedKeys(new Set());
    lastSelectedIndexRef.current = null;
    announcePolite("Selection cleared");
  }, [announcePolite]);

  // Debounced polite live announcements for result/filter count changes,
  // suppressed while SSE streaming is active and announced once streaming completes.
  useEffect(() => {
    const streamingJustFinished = prevStreamingRef.current && !isStreaming;
    prevStreamingRef.current = isStreaming;

    if (isStreaming) {
      if (announceTimerRef.current) {
        clearTimeout(announceTimerRef.current);
        announceTimerRef.current = null;
      }
      return;
    }

    if (!hasMountedRef.current && !streamingJustFinished) {
      hasMountedRef.current = true;
      return;
    }
    hasMountedRef.current = true;

    if (announceTimerRef.current) {
      clearTimeout(announceTimerRef.current);
    }

    const delay = streamingJustFinished ? 0 : 450;
    announceTimerRef.current = setTimeout(() => {
      const indexerSuffix =
        selectedIndexerFilters.length > 0
          ? `, filtered by ${selectedIndexerFilters.length} indexer${selectedIndexerFilters.length > 1 ? "s" : ""}`
          : "";
      const totalSuffix =
        isAnyFilterActive && results.length !== totalResults
          ? ` (of ${results.length.toLocaleString()})`
          : "";
      const message = `${totalResults.toLocaleString()} result${totalResults === 1 ? "" : "s"} shown${totalSuffix}${indexerSuffix}`;
      announcePolite(message);
      announceTimerRef.current = null;
    }, delay);

    return () => {
      if (announceTimerRef.current) {
        clearTimeout(announceTimerRef.current);
        announceTimerRef.current = null;
      }
    };
  }, [
    announcePolite,
    deferredFilter,
    isAnyFilterActive,
    isStreaming,
    results.length,
    selectedIndexerFilters.length,
    totalResults,
  ]);

  // Responsive window listener
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 640);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (linkCopyTimerRef.current) clearTimeout(linkCopyTimerRef.current);
      if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
    };
  }, []);

  const handleSort = useCallback(
    (field: SortField) => {
      if (onSortChange) {
        const nextDir: SortDirection =
          sortField === field
            ? sortDirection === "asc"
              ? "desc"
              : "asc"
            : "desc";
        onSortChange(field, nextDir);
      } else {
        setLocalSort((prev) => ({
          field,
          direction:
            prev.field === field
              ? prev.direction === "asc"
                ? "desc"
                : "asc"
              : "desc",
        }));
      }
    },
    [onSortChange, sortDirection, sortField]
  );

  const handleClearAllFilters = useCallback(() => {
    setFilterInput("");
    setFacets(DEFAULT_FACET_FILTERS);
    onClearIndexerFilters();
    filterInputRef.current?.focus();
  }, [onClearIndexerFilters, setFacets, setFilterInput]);

  // Keyboard navigation & single-key shortcuts for results table
  useEffect(() => {
    if (results.length === 0) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;

      // Escape inside fuzzy filter input blurs it
      if (
        e.key === "Escape" &&
        document.activeElement === filterInputRef.current
      ) {
        e.preventDefault();
        filterInputRef.current?.blur();
        return;
      }

      // Skip shortcuts when modals/drawers are open
      if (showShortcutsModal || inspectedResult) return;

      // Ignore single-key shortcuts when typing in inputs/textareas/selects/contenteditable
      if (isEditableTarget(e.target)) return;

      // Ignore when Ctrl/Meta/Alt held
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // `?` opens shortcuts help modal (Shift+/ produces '?')
      if (e.key === "?") {
        e.preventDefault();
        setShortcutsRestoreEl(
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : shortcutsBtnRef.current
        );
        setShowShortcutsModal(true);
        return;
      }

      // Ignore other shifted keys
      if (e.shiftKey) return;

      if (e.key === "/") {
        e.preventDefault();
        filterInputRef.current?.focus();
        return;
      }

      if (e.key === "Escape") {
        if (activeRowIndex !== null) {
          e.preventDefault();
          setActiveRowIndex(null);
        }
        return;
      }

      if (sortedResults.length === 0) return;

      const moveActiveRow = (nextIndex: number) => {
        const clamped = Math.max(
          0,
          Math.min(nextIndex, sortedResults.length - 1)
        );
        setActiveRowIndex(clamped);
        if (!isMobile) {
          const virtuoso = tableVirtuosoRef.current;
          if (virtuoso?.scrollIntoView) {
            virtuoso.scrollIntoView({ index: clamped, behavior: "auto" });
          } else {
            virtuoso?.scrollToIndex({ index: clamped, behavior: "auto" });
          }
        }
      };

      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        moveActiveRow(activeRowIndex === null ? 0 : activeRowIndex + 1);
        return;
      }

      if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        moveActiveRow(
          activeRowIndex === null
            ? sortedResults.length - 1
            : activeRowIndex - 1
        );
        return;
      }

      if (e.key === "Home") {
        e.preventDefault();
        moveActiveRow(0);
        return;
      }

      if (e.key === "End") {
        e.preventDefault();
        moveActiveRow(sortedResults.length - 1);
        return;
      }

      if (activeRowIndex === null) return;
      const activeResult = sortedResults[activeRowIndex];
      if (!activeResult) return;

      // Primary action: c or Enter (only Enter when body/non-button focused so buttons still activate normally)
      if (
        e.key === "c" ||
        (e.key === "Enter" &&
          !(
            document.activeElement instanceof HTMLButtonElement ||
            document.activeElement instanceof HTMLAnchorElement
          ))
      ) {
        e.preventDefault();
        const magnet = getPrimaryMagnetUri(activeResult);
        if (magnet) {
          handleRowCopy(
            "magnet",
            magnet,
            rowKeys[activeRowIndex] ?? getRowId(activeResult)
          );
        } else {
          const downloadUrl = getPrimaryDownloadLink(activeResult);
          if (downloadUrl) {
            window.open(downloadUrl, "_blank", "noopener,noreferrer");
          }
        }
        return;
      }

      if (e.key === "o") {
        const safeDetails = getSafeUrl(activeResult.Details);
        if (safeDetails !== "#") {
          e.preventDefault();
          window.open(safeDetails, "_blank", "noopener,noreferrer");
        }
        return;
      }

      if (e.key === "d") {
        e.preventDefault();
        setDrawerRestoreEl(
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null
        );
        setInspectedResult(activeResult);
        return;
      }

      if (e.key === "s" && onToggleSave) {
        e.preventDefault();
        onToggleSave(activeResult);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [
    activeRowIndex,
    handleRowCopy,
    inspectedResult,
    isMobile,
    onToggleSave,
    results.length,
    rowKeys,
    showShortcutsModal,
    sortedResults,
  ]);

  const scrollToTop = useCallback(() => {
    const activeRef = isMobile
      ? mobileVirtuosoRef.current
      : tableVirtuosoRef.current;
    activeRef?.scrollToIndex({ index: 0, behavior: "smooth" });
  }, [isMobile]);

  const handleAtTopStateChange = useCallback((atTop: boolean) => {
    setShowScrollTop(!atTop);
  }, []);

  const computeItemKey = useCallback(
    (index: number, result: JackettSearchResult) =>
      rowKeys[index] ?? getRowId(result),
    [rowKeys]
  );

  const handleInspectDetails = useCallback(
    (result: JackettSearchResult, triggerEl: HTMLElement | null) => {
      setDrawerRestoreEl(triggerEl);
      setInspectedResult(result);
    },
    []
  );

  const tableContext = useMemo<TableContext>(
    () => ({
      activeRowIndex,
      selectedKeys,
      rowKeys,
      onRowActivate: setActiveRowIndex,
    }),
    [activeRowIndex, rowKeys, selectedKeys]
  );

  const renderTableHeader = useCallback(
    () => (
      <ResultsTableHeader
        sortField={sortField}
        sortDirection={sortDirection}
        onSort={handleSort}
        allSelected={allVisibleSelected}
        someSelected={someVisibleSelected}
        onToggleSelectAll={handleToggleSelectAll}
      />
    ),
    [
      allVisibleSelected,
      handleSort,
      handleToggleSelectAll,
      someVisibleSelected,
      sortDirection,
      sortField,
    ]
  );

  const renderDesktopRowContent = useCallback(
    (index: number, result: JackettSearchResult) => {
      if (!result) return null;

      const rowId = rowKeys[index] ?? getRowId(result);
      const copiedType =
        copiedAction && copiedAction.id === rowId ? copiedAction.type : null;

      return (
        <ResultsTableRow
          result={result}
          rowIndex={index}
          rowId={rowId}
          copiedType={copiedType}
          onCopy={handleRowCopy}
          searchQuery={searchQuery}
          filterQuery={deferredFilter}
          isSelected={selectedKeys.has(rowId)}
          onToggleSelect={handleToggleRowSelect}
          isSaved={savedKeys?.has(getResultKey(result)) ?? false}
          onToggleSave={onToggleSave}
          onInspectDetails={handleInspectDetails}
        />
      );
    },
    [
      copiedAction,
      deferredFilter,
      handleInspectDetails,
      handleRowCopy,
      handleToggleRowSelect,
      onToggleSave,
      rowKeys,
      savedKeys,
      searchQuery,
      selectedKeys,
    ]
  );

  const renderMobileItemContent = useCallback(
    (index: number, result: JackettSearchResult) => {
      if (!result) return null;

      const rowId = rowKeys[index] ?? getRowId(result);
      const copiedType =
        copiedAction && copiedAction.id === rowId ? copiedAction.type : null;

      return (
        <div className="w-full">
          <ResultsMobileCard
            result={result}
            rowIndex={index}
            rowId={rowId}
            copiedType={copiedType}
            onCopy={handleRowCopy}
            searchQuery={searchQuery}
            filterQuery={deferredFilter}
            isSelected={selectedKeys.has(rowId)}
            onToggleSelect={handleToggleRowSelect}
            isSaved={savedKeys?.has(getResultKey(result)) ?? false}
            onToggleSave={onToggleSave}
            onInspectDetails={handleInspectDetails}
          />
        </div>
      );
    },
    [
      copiedAction,
      deferredFilter,
      handleInspectDetails,
      handleRowCopy,
      handleToggleRowSelect,
      onToggleSave,
      rowKeys,
      savedKeys,
      searchQuery,
      selectedKeys,
    ]
  );

  const handleCycleMinSeeders = () => {
    setFacets((prev) => {
      if (prev.minSeeders === null) {
        return { ...prev, minSeeders: MIN_SEEDER_PRESETS[0] };
      }
      const idx = MIN_SEEDER_PRESETS.indexOf(
        prev.minSeeders as (typeof MIN_SEEDER_PRESETS)[number]
      );
      if (idx === -1 || idx === MIN_SEEDER_PRESETS.length - 1) {
        return { ...prev, minSeeders: null };
      }
      return { ...prev, minSeeders: MIN_SEEDER_PRESETS[idx + 1] ?? null };
    });
  };

  const handleToggleTag = (field: "qualities" | "codecs", tag: string) => {
    setFacets((prev) => {
      const current = prev[field];
      const next = current.includes(tag)
        ? current.filter((t) => t !== tag)
        : [...current, tag];
      return { ...prev, [field]: next };
    });
  };

  const handleCopyLinkClick = async () => {
    if (!onCopySearchLink) return;
    const ok = await onCopySearchLink();
    if (ok) {
      setLinkCopied(true);
      if (linkCopyTimerRef.current) clearTimeout(linkCopyTimerRef.current);
      linkCopyTimerRef.current = setTimeout(() => {
        setLinkCopied(false);
      }, 1500);
    }
  };

  if (results.length === 0) return null;

  return (
    <section aria-labelledby={headingId}>
      <Card className="border-border bg-background shadow-sm rounded-xl overflow-hidden relative">
        <CardHeader className="p-3 sm:p-5 sm:pb-4 border-b border-border/30">
          <div className="flex flex-col gap-3 sm:gap-3.5">
            {/* Header Row: Title, Showing X of Y, Sort Pills, Copy Link & Shortcuts */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <SectionHeading
                  id={headingId}
                  as="h2"
                  icon={<Search className="h-4 w-4 text-primary" />}
                  iconContainerClassName="p-1.5 sm:p-2 bg-primary/10 rounded-lg"
                  headingClassName="text-xs sm:text-sm text-foreground/90"
                >
                  Results
                </SectionHeading>
                <span className="rounded-md bg-secondary/70 px-2.5 py-0.5 text-xs font-semibold text-muted-foreground font-mono tabular-nums">
                  {isAnyFilterActive
                    ? `Showing ${totalResults.toLocaleString()} of ${results.length.toLocaleString()}`
                    : `(${totalResults.toLocaleString()})`}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Desktop Relevance & Age sort pills for parity with mobile */}
                {!isMobile && (
                  <div
                    role="group"
                    aria-label="Additional sort options"
                    className="hidden sm:inline-flex items-center gap-1"
                  >
                    <button
                      type="button"
                      aria-pressed={sortField === "Relevance"}
                      onClick={() => handleSort("Relevance")}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                        sortField === "Relevance"
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-muted-foreground border-border/70 hover:text-foreground hover:border-primary/40"
                      }`}
                    >
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      Relevance
                      {sortField === "Relevance" && (
                        <span aria-hidden="true">
                          {sortDirection === "asc" ? "↑" : "↓"}
                        </span>
                      )}
                    </button>
                    {hasPublishDates && (
                      <button
                        type="button"
                        aria-pressed={sortField === "PublishDate"}
                        onClick={() => handleSort("PublishDate")}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                          sortField === "PublishDate"
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background text-muted-foreground border-border/70 hover:text-foreground hover:border-primary/40"
                        }`}
                      >
                        Age
                        {sortField === "PublishDate" && (
                          <span aria-hidden="true">
                            {sortDirection === "asc" ? "↑" : "↓"}
                          </span>
                        )}
                      </button>
                    )}
                  </div>
                )}

                {selectedIndexerFilters.length > 0 && (
                  <span className="text-[10px] sm:text-[11px] font-bold tracking-wide text-primary bg-primary/10 px-2.5 py-1 rounded-full border border-primary/20">
                    {selectedIndexerFilters.length} indexer
                    {selectedIndexerFilters.length > 1 ? "s" : ""} filtered
                  </span>
                )}

                {onCopySearchLink && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyLinkClick}
                    className="h-7 px-2.5 text-[11px] font-semibold rounded-full gap-1.5 border-border/70"
                  >
                    {linkCopied ? (
                      <>
                        <Check
                          className="h-3 w-3 text-emerald-600 dark:text-emerald-400"
                          aria-hidden="true"
                        />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3 w-3" aria-hidden="true" />
                        <span className="hidden sm:inline">
                          Copy search link
                        </span>
                        <span className="sm:hidden">Share</span>
                      </>
                    )}
                  </Button>
                )}

                <Button
                  ref={shortcutsBtnRef}
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Keyboard shortcuts"
                  title="Keyboard shortcuts (?)"
                  onClick={() => {
                    setShortcutsRestoreEl(shortcutsBtnRef.current);
                    setShowShortcutsModal(true);
                  }}
                  className="hidden sm:inline-flex h-7 px-2 text-xs font-mono font-bold rounded-full border border-border/60 text-muted-foreground hover:text-foreground"
                >
                  <Keyboard className="h-3.5 w-3.5 mr-1" aria-hidden="true" />?
                </Button>
              </div>
            </div>

            {/* Controls Row: Fuzzy Filter & Clear All Button */}
            <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 items-center">
              <div className="relative w-full group">
                <Input
                  ref={filterInputRef}
                  placeholder="Fuzzy filter (e.g. '720p', 'hevc', 'repack')..."
                  value={filterInput}
                  onChange={(e) => setFilterInput(e.target.value)}
                  aria-label="Fuzzy filter search results"
                  className="h-10 pl-10 pr-12 text-sm bg-secondary/30 border-input rounded-full transition-all duration-200 focus:ring-2 focus:ring-primary/40 focus:border-primary shadow-sm"
                />
                <div
                  aria-hidden="true"
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors"
                >
                  {isFiltering ? (
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                </div>
                {filterInput ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label="Clear filter text"
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 p-0 rounded-full hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => {
                      setFilterInput("");
                      filterInputRef.current?.focus();
                    }}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                ) : (
                  <kbd
                    aria-hidden="true"
                    className="hidden sm:inline-flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-muted-foreground bg-background border border-border rounded pointer-events-none"
                  >
                    /
                  </kbd>
                )}
              </div>

              {isAnyFilterActive && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-10 px-4 text-xs font-bold uppercase tracking-wider text-destructive bg-destructive/5 hover:bg-destructive/15 rounded-full whitespace-nowrap transition-all border border-destructive/20 w-full sm:w-auto"
                  onClick={handleClearAllFilters}
                >
                  Clear all filters
                </Button>
              )}
            </div>

            {/* Structured Facet Toolbar Row */}
            <div
              role="group"
              aria-label="Structured torrent filters"
              className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5 sm:flex-wrap sm:overflow-visible"
            >
              {/* Health / Seeders */}
              <button
                type="button"
                aria-pressed={facets.hideDead}
                onClick={() =>
                  setFacets((prev) => ({ ...prev, hideDead: !prev.hideDead }))
                }
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                  facets.hideDead
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-background text-foreground/80 border-border/70 hover:bg-secondary/60"
                }`}
              >
                Hide dead
              </button>

              <button
                type="button"
                aria-pressed={facets.minSeeders !== null}
                onClick={handleCycleMinSeeders}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                  facets.minSeeders !== null
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-background text-foreground/80 border-border/70 hover:bg-secondary/60"
                }`}
              >
                {facets.minSeeders !== null
                  ? `Min seeds: ${facets.minSeeders}+`
                  : "Min seeds"}
              </button>

              <span
                aria-hidden="true"
                className="mx-1 h-4 w-px bg-border/60 shrink-0"
              />

              {/* Size presets */}
              {SIZE_PRESETS.map(({ key, label }) => {
                const active = facets.sizePreset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setFacets((prev) => ({
                        ...prev,
                        sizePreset: prev.sizePreset === key ? null : key,
                      }))
                    }
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                      active
                        ? "bg-primary text-primary-foreground border-primary shadow-xs"
                        : "bg-background text-foreground/80 border-border/70 hover:bg-secondary/60"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}

              <span
                aria-hidden="true"
                className="mx-1 h-4 w-px bg-border/60 shrink-0"
              />

              {/* Quality & Codec chips */}
              {QUALITY_CHIPS.map((q) => {
                const active = facets.qualities.includes(q);
                return (
                  <button
                    key={q}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleTag("qualities", q)}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                      active
                        ? "bg-primary text-primary-foreground border-primary shadow-xs"
                        : "bg-background text-foreground/80 border-border/70 hover:bg-secondary/60"
                    }`}
                  >
                    {q}
                  </button>
                );
              })}

              {CODEC_CHIPS.map((c) => {
                const active = facets.codecs.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleTag("codecs", c)}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                      active
                        ? "bg-primary text-primary-foreground border-primary shadow-xs"
                        : "bg-background text-foreground/80 border-border/70 hover:bg-secondary/60"
                    }`}
                  >
                    {c}
                  </button>
                );
              })}

              {(hasFreeleech || facets.freeleechOnly) && (
                <>
                  <span
                    aria-hidden="true"
                    className="mx-1 h-4 w-px bg-border/60 shrink-0"
                  />
                  <button
                    type="button"
                    aria-pressed={facets.freeleechOnly}
                    onClick={() =>
                      setFacets((prev) => ({
                        ...prev,
                        freeleechOnly: !prev.freeleechOnly,
                      }))
                    }
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                      facets.freeleechOnly
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                        : "bg-background text-emerald-700 dark:text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/10"
                    }`}
                  >
                    Freeleech
                  </button>
                </>
              )}

              {availableYears.length > 0 && (
                <>
                  <span
                    aria-hidden="true"
                    className="mx-1 h-4 w-px bg-border/60 shrink-0"
                  />
                  <select
                    aria-label="Filter by year"
                    value={facets.year !== null ? String(facets.year) : ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFacets((prev) => ({
                        ...prev,
                        year: val ? Number(val) : null,
                      }));
                    }}
                    className="shrink-0 rounded-full border border-border/70 bg-background py-1 pl-2.5 pr-6 text-[11px] font-semibold text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
                  >
                    <option value="">All Years</option>
                    {availableYears.map((yr) => (
                      <option key={yr} value={String(yr)}>
                        Year: {yr}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0 sm:p-2 sm:pt-0">
          {/* Mobile Sort Controller */}
          {isMobile && sortedResults.length > 0 && (
            <div className="flex justify-between items-center px-3 py-2 border-b border-border/40 bg-muted/20">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Sort by:{" "}
                <strong className="text-foreground">{sortField}</strong> (
                {sortDirection.toUpperCase()})
              </span>
              <MobileSortModal
                currentSort={sortField}
                currentDirection={sortDirection}
                onSort={(f, d) => {
                  if (onSortChange) {
                    onSortChange(f as SortField, d);
                  } else {
                    setLocalSort({ field: f as SortField, direction: d });
                  }
                }}
                options={MOBILE_SORT_OPTIONS}
              />
            </div>
          )}

          {/* Inline Empty Filter State vs Virtualized Dataset */}
          {sortedResults.length === 0 ? (
            <EmptyFilterState
              totalUnfilteredCount={results.length}
              filterText={filterInput}
              selectedIndexerCount={selectedIndexerFilters.length}
              hasFacetFilters={hasFacets}
              onClearTextFilter={() => {
                setFilterInput("");
                filterInputRef.current?.focus();
              }}
              onClearFacetFilters={() => setFacets(DEFAULT_FACET_FILTERS)}
              onClearIndexerFilters={onClearIndexerFilters}
              onClearAllFilters={handleClearAllFilters}
            />
          ) : (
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

              {/* Floating Back to Top Button */}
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
          )}

          {/* Sticky Bulk Action Bar */}
          {selectedVisibleCount > 0 && (
            <div
              role="region"
              aria-label="Bulk selection actions"
              className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-2.5 border-t border-primary/30 bg-background/95 backdrop-blur-sm px-4 py-3 shadow-lg"
            >
              <span className="text-xs font-bold text-foreground font-mono tabular-nums">
                {selectedVisibleCount} selected
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {onBulkCopyMagnets && (
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    className="rounded-full h-8 px-3.5 text-xs font-semibold"
                    onClick={() => onBulkCopyMagnets(selectedVisibleResults)}
                  >
                    <Copy className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                    Copy magnets
                  </Button>
                )}
                {onExportMagnetsTxt && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-full h-8 px-3.5 text-xs font-semibold"
                    onClick={() => onExportMagnetsTxt(selectedVisibleResults)}
                  >
                    <Download
                      className="h-3.5 w-3.5 mr-1.5"
                      aria-hidden="true"
                    />
                    Export .txt
                  </Button>
                )}
                {onSaveMany && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-full h-8 px-3.5 text-xs font-semibold"
                    onClick={() => {
                      const added = onSaveMany(selectedVisibleResults);
                      announcePolite(
                        `Saved ${added} torrent${added === 1 ? "" : "s"}`
                      );
                    }}
                  >
                    <Bookmark
                      className="h-3.5 w-3.5 mr-1.5"
                      aria-hidden="true"
                    />
                    Save selected
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="rounded-full h-8 px-3 text-xs font-semibold text-muted-foreground hover:text-destructive"
                  onClick={handleClearSelection}
                >
                  Clear selection
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Torrent Details Slide-over Drawer (lazy-loaded on demand) */}
      {inspectedResult && (
        <Suspense fallback={null}>
          <TorrentDetailsDrawer
            result={inspectedResult}
            onClose={() => setInspectedResult(null)}
            onCopy={onCopy}
            isSaved={savedKeys?.has(getResultKey(inspectedResult)) ?? false}
            onToggleSave={(res) => onToggleSave?.(res)}
            restoreFocusTo={drawerRestoreEl}
          />
        </Suspense>
      )}

      {/* Keyboard Shortcuts Cheat-Sheet Modal (lazy-loaded on demand) */}
      {showShortcutsModal && (
        <Suspense fallback={null}>
          <KeyboardShortcutsModal
            open={showShortcutsModal}
            onClose={() => setShowShortcutsModal(false)}
            restoreFocusTo={shortcutsRestoreEl}
          />
        </Suspense>
      )}
    </section>
  );
});
