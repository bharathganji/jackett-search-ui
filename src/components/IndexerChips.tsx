import { memo, useMemo } from "react";

import { AlertTriangle, ExternalLink, Loader2, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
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
}

export const IndexerChips = memo(function IndexerChips({
  results,
  indexers,
  selectedIndexerFilters,
  onToggleFilter,
  onClearFilters,
  indexerStatuses,
  onRetryFailed,
}: IndexerChipsProps) {
  const { indexerStats, failedIds } = useMemo(() => {
    const stats = new Map<string, number>();
    for (const result of results) {
      stats.set(result.IndexerId, (stats.get(result.IndexerId) || 0) + 1);
    }

    // Precompute site links for O(1) lookup
    const siteLinks = new Map<string, string | undefined>();
    for (const indexer of indexers) {
      siteLinks.set(indexer.id, indexer.site_link);
    }

    const allIds = new Set<string>(stats.keys());
    if (indexerStatuses) {
      for (const id of Object.keys(indexerStatuses)) {
        allIds.add(id);
      }
    }

    const failed: string[] = [];
    const entries = Array.from(allIds).map((indexerId) => {
      const count = stats.get(indexerId) ?? 0;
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

    return { indexerStats: entries, failedIds: failed };
  }, [results, indexers, indexerStatuses]);

  if (indexerStats.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-3 p-4 bg-secondary/30 rounded-xl border border-border/60 shadow-sm">
      <div className="flex items-center gap-2 mr-2">
        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">
          Filter by:
        </span>
      </div>
      <div className="flex flex-wrap gap-2.5">
        {indexerStats.map(({ indexerId, count, siteLink, status, error }) => {
          const isFiltered = selectedIndexerFilters.includes(indexerId);
          const isActive = selectedIndexerFilters.length === 0 || isFiltered;
          const isFailed = status === "failed";
          const isPending = status === "pending";
          const isEmpty = status === "empty" && count === 0;

          return (
            <div
              key={indexerId}
              role="button"
              tabIndex={0}
              title={
                isFailed
                  ? `${indexerId}: ${error || "Failed"}`
                  : isPending
                    ? `${indexerId}: searching...`
                    : isEmpty
                      ? `${indexerId}: 0 results`
                      : `${indexerId}: ${count} results`
              }
              className={`flex items-center gap-2.5 px-3.5 py-1.5 rounded-full border transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                isFailed
                  ? "bg-destructive/10 border-destructive/40 text-destructive"
                  : isFiltered
                    ? "bg-primary text-primary-foreground border-primary scale-[1.02] shadow-sm"
                    : selectedIndexerFilters.length > 0 && !isFiltered
                      ? "bg-secondary/10 border-transparent opacity-40 hover:opacity-100 hover:bg-secondary/30"
                      : isEmpty
                        ? "bg-background/60 border-border/40 text-muted-foreground"
                        : "bg-background border-border/40 hover:border-primary/40 hover:bg-primary/5 shadow-sm"
              }`}
              onClick={() => {
                if (count > 0) {
                  onToggleFilter(indexerId);
                }
              }}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && count > 0) {
                  e.preventDefault();
                  onToggleFilter(indexerId);
                }
              }}
            >
              {isPending && (
                <Loader2
                  className="h-3 w-3 animate-spin text-primary"
                  aria-label="Searching"
                />
              )}
              {isFailed && (
                <AlertTriangle
                  className="h-3 w-3 text-destructive"
                  aria-label="Failed"
                />
              )}
              <span
                className={`text-xs font-bold tracking-tight ${
                  isFailed
                    ? "text-destructive"
                    : isFiltered
                      ? "text-primary-foreground"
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
                    ? "bg-destructive/20 text-destructive"
                    : isFiltered
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : "bg-primary/10 text-primary"
                }`}
              >
                {isFailed ? "ERR" : count}
              </span>
              {siteLink && (
                <button
                  type="button"
                  className={`p-1 transition-colors focus:outline-none rounded-full ${isFiltered ? "hover:bg-primary-foreground/20 text-primary-foreground/80 hover:text-primary-foreground" : "hover:bg-primary/10 hover:text-primary text-muted-foreground"}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    const safeUrl = getSafeUrl(siteLink);
                    if (safeUrl !== "#")
                      window.open(safeUrl, "_blank", "noopener,noreferrer");
                  }}
                  title={`Visit ${indexerId} site`}
                  aria-label={`Visit ${indexerId} site`}
                >
                  <ExternalLink className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2 ml-auto">
        {failedIds.length > 0 && onRetryFailed && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-[10px] h-8 px-3 font-bold uppercase tracking-wider border-destructive/40 text-destructive hover:bg-destructive/10 rounded-full"
            onClick={() => onRetryFailed(failedIds)}
          >
            <RefreshCw className="h-3 w-3 mr-1.5" />
            Retry failed ({failedIds.length})
          </Button>
        )}

        {selectedIndexerFilters.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-[10px] h-8 px-4 font-bold uppercase tracking-widest text-destructive hover:bg-destructive/10 rounded-full transition-all"
            onClick={onClearFilters}
          >
            Reset Filters
          </Button>
        )}
      </div>
    </div>
  );
});
