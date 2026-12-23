import { type ReactNode, memo } from "react";

import { Activity, AlertTriangle, Loader2 } from "lucide-react";
import { Virtuoso } from "react-virtuoso";

import { Button } from "@/components/ui/button";
import { SelectionCheckbox } from "@/components/ui/selection-checkbox";
import type { DownloadTorrentItem } from "@/lib/api";

interface MemoizedQueueVirtuosoListProps {
  visibleTorrents: readonly DownloadTorrentItem[];
  computeItemKey: (index: number, item: DownloadTorrentItem) => string;
  renderQueueItem: (index: number, item: DownloadTorrentItem) => ReactNode;
}

const MemoizedQueueVirtuosoList = memo(function MemoizedQueueVirtuosoList({
  visibleTorrents,
  computeItemKey,
  renderQueueItem,
}: MemoizedQueueVirtuosoListProps) {
  return (
    <Virtuoso
      className="flex-1 min-h-0"
      data={visibleTorrents as DownloadTorrentItem[]}
      overscan={200}
      computeItemKey={computeItemKey}
      itemContent={renderQueueItem}
    />
  );
});

export interface DownloadQueueListBodyProps {
  torrents: readonly DownloadTorrentItem[];
  visibleTorrents: readonly DownloadTorrentItem[];
  loading: boolean;
  error: string | null;
  hasActiveFilters: boolean;
  allVisibleSelected: boolean;
  someVisibleSelected: boolean;
  onToggleSelectAllVisible: () => void;
  onResetFilters: () => void;
  computeItemKey: (index: number, item: DownloadTorrentItem) => string;
  renderQueueItem: (
    index: number,
    item: DownloadTorrentItem
  ) => React.ReactNode;
}

export function DownloadQueueListBody({
  torrents,
  visibleTorrents,
  loading,
  error,
  hasActiveFilters,
  allVisibleSelected,
  someVisibleSelected,
  onToggleSelectAllVisible,
  onResetFilters,
  computeItemKey,
  renderQueueItem,
}: DownloadQueueListBodyProps) {
  return (
    <>
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive flex items-start gap-2 shrink-0"
        >
          <AlertTriangle
            className="h-4 w-4 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Download client unreachable</p>
            <p className="opacity-90 mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {torrents.length > 0 && (
        <div className="flex items-center justify-between gap-2 px-1 py-0.5 text-xs text-muted-foreground shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <SelectionCheckbox
              checked={allVisibleSelected}
              indeterminate={someVisibleSelected}
              disabled={visibleTorrents.length === 0}
              onChange={onToggleSelectAllVisible}
              ariaLabel="Select all visible torrents"
            />
            <span className="font-medium text-foreground/90 truncate">
              Select all visible ({visibleTorrents.length})
            </span>
          </div>
          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onResetFilters}
              className="h-7 px-2 text-xs font-medium text-muted-foreground hover:text-foreground shrink-0"
            >
              Clear filters
            </Button>
          )}
        </div>
      )}

      {loading && torrents.length === 0 ? (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-2"
        >
          <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
          <p className="text-xs">Loading active torrents...</p>
        </div>
      ) : visibleTorrents.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground gap-2">
          <Activity className="h-6 w-6 opacity-50" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">
            {hasActiveFilters && torrents.length > 0
              ? "No torrents match the current filters"
              : "No torrents in this view"}
          </p>
          <p className="text-xs max-w-xs">
            {hasActiveFilters && torrents.length > 0
              ? "Try adjusting or resetting your active queue filters."
              : "Send a torrent from search results to track live progress here."}
          </p>
          {hasActiveFilters && torrents.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onResetFilters}
              className="mt-1 h-8 px-3 text-xs font-semibold"
            >
              Reset filters
            </Button>
          )}
        </div>
      ) : (
        <MemoizedQueueVirtuosoList
          visibleTorrents={visibleTorrents}
          computeItemKey={computeItemKey}
          renderQueueItem={renderQueueItem}
        />
      )}
    </>
  );
}
