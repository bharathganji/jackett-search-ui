import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { ArrowUp, Loader2, Search, X } from "lucide-react";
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
import type { JackettSearchResult } from "@/types/search";

import { useFilteredResults } from "../hooks/useFilteredResults";
import type { Indexer } from "../types/indexer";
import { ResultsMobileCard } from "./results/ResultsMobileCard";
import { ResultsTableHeader } from "./results/ResultsTableHeader";
import { type CopiedAction, ResultsTableRow } from "./results/ResultsTableRow";

interface ResultsTableProps {
  results: JackettSearchResult[];
  onCopy: (type: "magnet" | "source", content: string) => void;
  indexers: Indexer[];
  selectedIndexerFilters: string[];
  searchQuery: string;
  onClearIndexerFilters: () => void;
  isStreaming?: boolean;
}

const MOBILE_SORT_OPTIONS: SortOption[] = [
  { key: "Seeders", label: "Seeds" },
  { key: "Size", label: "Size" },
  { key: "Title", label: "Title" },
  { key: "Relevance", label: "Relevance" },
];

const TABLE_COMPONENTS: TableComponents<JackettSearchResult> = {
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
  TableRow: ({ item: _item, ...props }) => (
    <tr
      {...props}
      className="border-b border-border/50 hover:bg-muted/50 text-sm transition-colors group"
    />
  ),
};

export const ResultsTable = memo(function ResultsTable({
  results,
  onCopy,
  selectedIndexerFilters,
  searchQuery,
  onClearIndexerFilters,
  isStreaming = false,
}: ResultsTableProps) {
  const headingId = useId();
  const { announcePolite } = useAnnouncer();

  // --- UI & Filter State ---
  const [filterInput, setFilterInput] = useState("");
  const deferredFilter = useDeferredValue(filterInput);
  const isFiltering = filterInput !== deferredFilter;

  // Sorting defaults to Seeders descending
  const [sortField, setSortField] =
    useState<keyof JackettSearchResult>("Seeders");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  // Viewport & Scroll State
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );
  const [showScrollTop, setShowScrollTop] = useState(false);
  const tableVirtuosoRef = useRef<TableVirtuosoHandle>(null);
  const mobileVirtuosoRef = useRef<VirtuosoHandle>(null);
  const filterInputRef = useRef<HTMLInputElement>(null);

  // Micro-interaction: Granular copied state
  const [copiedAction, setCopiedAction] = useState<CopiedAction | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const announceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevStreamingRef = useRef(isStreaming);
  const hasMountedRef = useRef(false);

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
  const { sortedResults, totalResults } = useFilteredResults({
    results,
    filter: deferredFilter,
    searchQuery,
    selectedIndexerFilters,
    sortField,
    sortDirection,
  });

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
      const message = `${totalResults.toLocaleString()} result${totalResults === 1 ? "" : "s"} shown${indexerSuffix}`;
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
    isStreaming,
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
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      if (announceTimerRef.current) {
        clearTimeout(announceTimerRef.current);
      }
    };
  }, []);

  const handleSort = useCallback((field: keyof JackettSearchResult) => {
    setSortField((prevField) => {
      if (prevField === field) {
        setSortDirection((prevDir) => (prevDir === "asc" ? "desc" : "asc"));
        return prevField;
      }
      setSortDirection("desc");
      return field;
    });
  }, []);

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
      result.InfoHash ||
      result.Link ||
      `${result.Title}-${result.IndexerId}-${index}`,
    []
  );

  const renderTableHeader = useCallback(
    () => (
      <ResultsTableHeader
        sortField={sortField}
        sortDirection={sortDirection}
        onSort={handleSort}
      />
    ),
    [handleSort, sortDirection, sortField]
  );

  const renderDesktopRowContent = useCallback(
    (_index: number, result: JackettSearchResult) => {
      if (!result) return null;

      const rowId =
        result.InfoHash || result.Link || `${result.Title}-${result.IndexerId}`;
      const copiedType =
        copiedAction && copiedAction.id === rowId ? copiedAction.type : null;

      return (
        <ResultsTableRow
          result={result}
          copiedType={copiedType}
          onCopy={handleRowCopy}
        />
      );
    },
    [copiedAction, handleRowCopy]
  );

  const renderMobileItemContent = useCallback(
    (_index: number, result: JackettSearchResult) => {
      if (!result) return null;

      const rowId =
        result.InfoHash || result.Link || `${result.Title}-${result.IndexerId}`;
      const copiedType =
        copiedAction && copiedAction.id === rowId ? copiedAction.type : null;

      return (
        <div className="w-full">
          <ResultsMobileCard
            result={result}
            copiedType={copiedType}
            onCopy={handleRowCopy}
          />
        </div>
      );
    },
    [copiedAction, handleRowCopy]
  );

  if (results.length === 0) return null;

  return (
    <section aria-labelledby={headingId}>
      <Card className="border-border bg-background shadow-sm rounded-xl overflow-hidden relative">
        <CardHeader className="p-3 sm:p-5 sm:pb-3 border-b border-border/30">
          <div className="flex flex-col gap-3 sm:gap-4">
            {/* Header Row: Title & Result Stats */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SectionHeading
                  id={headingId}
                  as="h2"
                  icon={<Search className="h-4 w-4 text-primary" />}
                  iconContainerClassName="p-1.5 sm:p-2 bg-primary/10 rounded-lg"
                  headingClassName="text-xs sm:text-sm text-foreground/90"
                >
                  Results
                </SectionHeading>
                <span className="text-xs font-semibold text-muted-foreground font-mono tabular-nums">
                  ({totalResults.toLocaleString()})
                </span>
              </div>

              <div className="flex items-center gap-2">
                {selectedIndexerFilters.length > 0 && (
                  <span className="text-[10px] sm:text-[11px] font-bold tracking-wide text-primary bg-primary/10 px-2.5 py-1 rounded-full border border-primary/20">
                    {selectedIndexerFilters.length} indexer
                    {selectedIndexerFilters.length > 1 ? "s" : ""} filtered
                  </span>
                )}
              </div>
            </div>

            {/* Controls Row: Search Filter & Clear Button */}
            <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-4 items-center">
              <div className="relative w-full group">
                <Input
                  ref={filterInputRef}
                  placeholder="Fuzzy filter (e.g. '720p', 'hevc', 'repack')..."
                  value={filterInput}
                  onChange={(e) => setFilterInput(e.target.value)}
                  aria-label="Fuzzy filter search results"
                  className="h-10 pl-10 pr-10 text-sm bg-secondary/30 border-input rounded-full transition-all duration-200 focus:ring-2 focus:ring-primary/40 focus:border-primary shadow-sm"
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
                {filterInput && (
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
                )}
              </div>

              {(filterInput || selectedIndexerFilters.length > 0) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-10 px-4 text-xs font-bold uppercase tracking-wider text-destructive bg-destructive/5 hover:bg-destructive/15 rounded-full whitespace-nowrap transition-all border border-destructive/20 w-full sm:w-auto"
                  onClick={() => {
                    setFilterInput("");
                    onClearIndexerFilters();
                    filterInputRef.current?.focus();
                  }}
                >
                  Clear all filters
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0 sm:p-2 sm:pt-0">
          {/* Mobile Sort Controller */}
          {isMobile && (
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
                  setSortField(f as keyof JackettSearchResult);
                  setSortDirection(d);
                }}
                options={MOBILE_SORT_OPTIONS}
              />
            </div>
          )}

          {/* Continuous Full-Dataset Virtualization */}
          <div className="h-[calc(100dvh-260px)] min-h-[460px] relative">
            {!isMobile ? (
              <TableVirtuoso
                ref={tableVirtuosoRef}
                className="h-full scrollbar-thin scrollbar-thumb-primary/20"
                data={sortedResults}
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
        </CardContent>
      </Card>
    </section>
  );
});
