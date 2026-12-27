import { memo, useId, useMemo, useRef, useState } from "react";

import { AlertTriangle, ExternalLink, Loader2, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { StatusDisclosurePopover } from "@/components/ui/status-disclosure-popover";
import { getResultMirrors } from "@/lib/mirrorGrouping";
import { getSafeUrl } from "@/lib/utils";
import type { Indexer } from "@/types/indexer";
import type { IndexerSearchStatus, JackettSearchResult } from "@/types/search";

interface IndexerChipsProps {
  results: JackettSearchResult[];
  indexers: Indexer[];
  selectedIndexerFilters: string[];
  onToggleFilter: (indexerId: string) => void;
  onClearFilters: () => void;
  indexerStatuses?: Record<string, IndexerSearchStatus>;
  onRetryFailed?: (failedIds: string[]) => void;
  loading?: boolean;
}

export const IndexerChips = memo(function IndexerChips({
  results,
  indexers,
  selectedIndexerFilters,
  onToggleFilter,
  onClearFilters,
  indexerStatuses,
  onRetryFailed,
  loading = false,
}: IndexerChipsProps) {
  const filterLabelId = useId();
  const failedPopoverId = useId();
  const chipButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const activeFailedTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [showZeroMatch, setShowZeroMatch] = useState(false);
  const [openFailedId, setOpenFailedId] = useState<string | null>(null);

  const selectedFilterSet = useMemo(
    () => new Set(selectedIndexerFilters),
    [selectedIndexerFilters]
  );

  const resultCounts = useMemo(() => {
    const stats = new Map<string, number>();
    for (const result of results) {
      const seenInResult = new Set<string>();
      for (const mirror of getResultMirrors(result)) {
        if (!mirror.IndexerId || seenInResult.has(mirror.IndexerId)) continue;
        seenInResult.add(mirror.IndexerId);
        stats.set(mirror.IndexerId, (stats.get(mirror.IndexerId) || 0) + 1);
      }
    }
    return stats;
  }, [results]);

  const siteLinks = useMemo(() => {
    const links = new Map<string, string | undefined>();
    for (const indexer of indexers) {
      links.set(indexer.id, indexer.site_link);
    }
    return links;
  }, [indexers]);

  const { indexerStats, failedIds } = useMemo(() => {
    const allIds = new Set<string>(resultCounts.keys());
    if (indexerStatuses) {
      for (const id of Object.keys(indexerStatuses)) {
        allIds.add(id);
      }
    }

    const failed: string[] = [];
    const entries = Array.from(allIds).map((indexerId) => {
      const count = resultCounts.get(indexerId) ?? 0;
      const statusEntry = indexerStatuses?.[indexerId];
      const status = statusEntry?.status ?? (count > 0 ? "complete" : "empty");
      if (status === "failed") {
        failed.push(indexerId);
      }
      return {
        indexerId,
        count,
        siteLink: siteLinks.get(indexerId),
        status,
        error: statusEntry?.error,
      };
    });

    entries.sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      const rank = (s: string) =>
        s === "failed" ? 2 : s === "pending" ? 1 : 0;
      const rankDiff = rank(b.status) - rank(a.status);
      if (rankDiff !== 0) return rankDiff;
      return a.indexerId.localeCompare(b.indexerId);
    });

    return { indexerStats: entries, failedIds: failed };
  }, [resultCounts, siteLinks, indexerStatuses]);

  const { visibleIndexerStats, zeroMatchCount } = useMemo(() => {
    let zeroCount = 0;
    const visible: typeof indexerStats = [];

    for (const entry of indexerStats) {
      const isHideableZero =
        entry.count === 0 &&
        !selectedFilterSet.has(entry.indexerId) &&
        entry.status !== "failed" &&
        entry.status !== "pending";
      if (isHideableZero) {
        zeroCount++;
        if (showZeroMatch) {
          visible.push(entry);
        }
      } else {
        visible.push(entry);
      }
    }

    return { visibleIndexerStats: visible, zeroMatchCount: zeroCount };
  }, [indexerStats, selectedFilterSet, showZeroMatch]);

  if (indexerStats.length === 0) {
    return null;
  }

  const handleResetFilters = () => {
    onClearFilters();
    const firstId =
      visibleIndexerStats[0]?.indexerId ?? indexerStats[0]?.indexerId;
    if (firstId) {
      chipButtonRefs.current[firstId]?.focus();
    }
  };

  const hasSecondaryActions =
    (failedIds.length > 0 && Boolean(onRetryFailed) && !loading) ||
    selectedIndexerFilters.length > 0;

  const openFailedEntry = openFailedId
    ? (visibleIndexerStats.find(
        (entry) => entry.indexerId === openFailedId && entry.status === "failed"
      ) ?? null)
    : null;
  activeFailedTriggerRef.current = openFailedEntry
    ? (chipButtonRefs.current[openFailedEntry.indexerId] ?? null)
    : null;

  return (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 p-3 sm:p-4 bg-secondary/30 rounded-xl border border-border/60 shadow-sm">
      <div className="flex items-center justify-between gap-2 sm:contents">
        <span
          id={filterLabelId}
          className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground shrink-0 sm:mr-1"
        >
          Filter by:
        </span>
        {zeroMatchCount > 0 && (
          <button
            type="button"
            aria-expanded={showZeroMatch}
            onClick={() => setShowZeroMatch((prev) => !prev)}
            className="sm:order-3 sm:ml-auto shrink-0 rounded-full border border-dashed border-control-border bg-background/80 px-2.5 py-1 text-[10px] sm:text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors"
          >
            {showZeroMatch
              ? "Hide 0 results"
              : `Show ${zeroMatchCount} with 0 results`}
          </button>
        )}
      </div>
      <div
        role="group"
        aria-labelledby={filterLabelId}
        className="flex flex-nowrap items-center gap-2 overflow-x-auto scrollbar-hide scroll-fade-r-mobile pb-1 pr-6 sm:order-2 sm:flex-wrap sm:overflow-visible sm:pb-0 sm:pr-0 sm:gap-2.5 min-w-0 sm:flex-1"
      >
        {visibleIndexerStats.map(
          ({ indexerId, count, siteLink, status, error }) => {
            const isFiltered = selectedFilterSet.has(indexerId);
            const isActive = selectedIndexerFilters.length === 0 || isFiltered;
            const isFailed = status === "failed";
            const isPending = status === "pending";
            const isCancelled = status === "cancelled";
            const isEmpty = status === "empty" && count === 0;

            const variant = isFailed
              ? "filterFailed"
              : isFiltered
                ? "filterActive"
                : selectedIndexerFilters.length > 0 && !isFiltered
                  ? "filterDimmed"
                  : isEmpty || isCancelled
                    ? "filterEmpty"
                    : "filter";

            const titleText = isFailed
              ? `${indexerId}: ${error || "Failed"}`
              : isPending
                ? `${indexerId}: searching...`
                : isCancelled
                  ? `${indexerId}: cancelled`
                  : isEmpty
                    ? `${indexerId}: 0 results`
                    : `${indexerId}: ${count} results`;

            const safeSiteUrl = siteLink ? getSafeUrl(siteLink) : "#";

            const failedDescription = isFailed ? error || "Failed" : undefined;
            const isFailedOpen =
              isFailed && openFailedEntry?.indexerId === indexerId;

            return (
              <Chip
                key={indexerId}
                className="shrink-0"
                buttonRef={(el) => {
                  chipButtonRefs.current[indexerId] = el;
                  if (openFailedEntry?.indexerId === indexerId) {
                    activeFailedTriggerRef.current = el;
                  }
                }}
                variant={variant}
                pressed={isFailed ? undefined : isFiltered}
                ariaDisabled={!isFailed && count === 0 && !isFiltered}
                title={isFailed ? undefined : titleText}
                description={failedDescription}
                ariaExpanded={isFailed ? isFailedOpen : undefined}
                ariaControls={isFailedOpen ? failedPopoverId : undefined}
                buttonClassName="gap-2 py-1.5"
                onClick={() => {
                  if (isFailed) {
                    setOpenFailedId((prev) =>
                      prev === indexerId ? null : indexerId
                    );
                  } else if (count > 0 || isFiltered) {
                    onToggleFilter(indexerId);
                  }
                }}
                trailingAction={
                  safeSiteUrl !== "#"
                    ? {
                        label: `Visit ${indexerId} site`,
                        title: `Visit ${indexerId} site`,
                        href: safeSiteUrl,
                        icon: (
                          <ExternalLink
                            className="h-3 w-3"
                            aria-hidden="true"
                          />
                        ),
                        className: isFiltered
                          ? "hover:bg-primary-foreground/20 text-primary-foreground/90 hover:text-primary-foreground"
                          : "hover:bg-primary/10 hover:text-primary text-muted-foreground",
                      }
                    : undefined
                }
              >
                {isPending && (
                  <>
                    <Loader2
                      className="h-3 w-3 animate-spin text-primary"
                      aria-hidden="true"
                    />
                    <span className="sr-only">Searching</span>
                  </>
                )}
                {isFailed && (
                  <>
                    <AlertTriangle
                      className="h-3 w-3 text-badge-destructive-soft-foreground"
                      aria-hidden="true"
                    />
                    <span className="sr-only">Failed</span>
                  </>
                )}
                {isCancelled && <span className="sr-only">Cancelled</span>}
                <span
                  className={`text-xs font-bold tracking-tight ${
                    isFailed
                      ? "text-badge-destructive-soft-foreground"
                      : isFiltered
                        ? "text-primary-foreground"
                        : isCancelled
                          ? "text-muted-foreground"
                          : isActive
                            ? "text-primary"
                            : "text-muted-foreground"
                  }`}
                >
                  {indexerId}
                </span>
                <span
                  className={`text-[10px] font-black px-1.5 py-0.5 rounded-full min-w-[22px] text-center transition-colors ${
                    isFailed
                      ? "bg-badge-destructive-soft-hover text-badge-destructive-soft-foreground"
                      : isFiltered
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : isCancelled || !isActive
                          ? "bg-secondary text-muted-foreground"
                          : "bg-badge-primary-soft text-badge-primary-soft-foreground"
                  }`}
                >
                  {isFailed ? "ERR" : count}
                </span>
              </Chip>
            );
          }
        )}
      </div>

      {hasSecondaryActions && (
        <div className="flex flex-wrap items-center gap-2 sm:order-4 sm:ml-auto">
          {failedIds.length > 0 && onRetryFailed && !loading && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-[10px] h-8 px-3 font-bold uppercase tracking-wider border-control-border-destructive text-destructive hover:bg-destructive/10 rounded-full"
              onClick={() => onRetryFailed(failedIds)}
            >
              <RefreshCw className="h-3 w-3 mr-1.5" aria-hidden="true" />
              Retry failed ({failedIds.length})
            </Button>
          )}

          {selectedIndexerFilters.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-[10px] h-8 px-4 font-bold uppercase tracking-widest text-destructive hover:bg-destructive/10 rounded-full transition-all"
              onClick={handleResetFilters}
            >
              Reset Filters
            </Button>
          )}
        </div>
      )}

      <StatusDisclosurePopover
        open={Boolean(openFailedEntry)}
        onClose={() => setOpenFailedId(null)}
        triggerRef={activeFailedTriggerRef}
        id={failedPopoverId}
        title={openFailedEntry ? `${openFailedEntry.indexerId} failed` : ""}
        description={openFailedEntry?.error || "Failed"}
        tone="destructive"
        action={
          openFailedEntry && onRetryFailed && !loading
            ? {
                label: `Retry ${openFailedEntry.indexerId}`,
                icon: <RefreshCw className="h-3 w-3" aria-hidden="true" />,
                onClick: () => {
                  const idToRetry = openFailedEntry.indexerId;
                  setOpenFailedId(null);
                  onRetryFailed([idToRetry]);
                },
              }
            : undefined
        }
      />
    </div>
  );
});
