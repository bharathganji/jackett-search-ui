import { lazy, useCallback, useId, useRef, useState } from "react";

import { BookmarkCheck, ChevronDown, Loader2 } from "lucide-react";

import { LazyPopoverDialog } from "@/components/ui/lazy-popover-dialog";
import { PopoverTriggerButton } from "@/components/ui/popover-trigger";
import type {
  SavedSearchRecipe,
  UpdateSavedSearchPatch,
} from "@/hooks/useSavedSearches";
import type { UrlSearchState } from "@/hooks/useUrlSearchState";
import type { WatchlistControllerState } from "@/hooks/useWatchlistAutoPolling";
import type {
  RecordSavedSearchCheckFn,
  RecordSavedSearchChecksBatchFn,
} from "@/hooks/useWatchlistBatchRunner";

const loadSavedSearchesPopoverBody = () =>
  import("./SavedSearchesPopoverBody").then((m) => ({
    default: m.SavedSearchesPopoverBody,
  }));

const SavedSearchesPopoverBody = lazy(loadSavedSearchesPopoverBody);

interface SavedSearchesPopoverProps {
  savedSearches: SavedSearchRecipe[];
  onApplySavedSearch: (recipe: SavedSearchRecipe) => void;
  onUpdateSavedSearch?:
    ((id: string, patch: UpdateSavedSearchPatch) => void) | undefined;
  onDeleteSavedSearch: (id: string) => void;
  onRecordSavedSearchCheck?: RecordSavedSearchCheckFn | undefined;
  onRecordSavedSearchChecksBatch?: RecordSavedSearchChecksBatchFn | undefined;
  watchlist?: WatchlistControllerState | undefined;
  onPrepareSavedSearches?: (() => void) | undefined;
  canUpdateCurrentFilters?: boolean | undefined;
  onGetCurrentSearchState?: (() => UrlSearchState) | undefined;
}

export function SavedSearchesPopover({
  savedSearches,
  onApplySavedSearch,
  onUpdateSavedSearch,
  onDeleteSavedSearch,
  onRecordSavedSearchCheck,
  onRecordSavedSearchChecksBatch,
  watchlist,
  onPrepareSavedSearches,
  canUpdateCurrentFilters,
  onGetCurrentSearchState,
}: SavedSearchesPopoverProps) {
  const [open, setOpen] = useState(false);
  const [localBatchProgress, setLocalBatchProgress] = useState({
    running: false,
    completed: 0,
    total: 0,
  });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();

  const totalUnseen = savedSearches.reduce(
    (sum, r) => sum + (r.lastUnseenCount ?? 0),
    0
  );

  const batchProgress = watchlist ?? localBatchProgress;

  const handlePreload = () => {
    void loadSavedSearchesPopoverBody();
  };

  const handleToggleOpen = () => {
    onPrepareSavedSearches?.();
    setOpen((prev) => !prev);
  };

  const handleBatchProgressChange = useCallback(
    (next: { running: boolean; completed: number; total: number }) => {
      setLocalBatchProgress((prev) =>
        prev.running === next.running &&
        prev.completed === next.completed &&
        prev.total === next.total
          ? prev
          : next
      );
    },
    []
  );

  return (
    <div className="relative">
      <PopoverTriggerButton
        ref={triggerRef}
        open={open}
        controlsId={popoverId}
        variant="outline"
        size="sm"
        onMouseEnter={handlePreload}
        onFocus={handlePreload}
        onClick={handleToggleOpen}
        className="relative h-9 px-3 rounded-full border-control-border bg-background hover:bg-primary/5 hover:border-control-border-primary gap-1.5 shadow-sm"
      >
        <BookmarkCheck
          className={`h-4 w-4 ${savedSearches.length > 0 ? "text-primary" : "text-muted-foreground"}`}
          aria-hidden="true"
        />
        <span className="text-xs font-semibold sr-only md:not-sr-only md:inline">
          Searches
        </span>
        <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold font-mono tabular-nums bg-badge-primary-soft text-badge-primary-soft-foreground">
          {savedSearches.length}
        </span>
        <span className="sr-only"> saved</span>
        {batchProgress.running && (
          <span
            title={`Checking saved searches (${batchProgress.completed} of ${batchProgress.total})`}
            className="inline-flex items-center gap-1 h-5 px-1.5 rounded-full text-[10px] font-bold font-mono tabular-nums bg-badge-primary-soft text-badge-primary-soft-foreground"
          >
            <Loader2
              className="h-3 w-3 animate-spin shrink-0"
              aria-hidden="true"
            />
            {batchProgress.completed}/{batchProgress.total}
            <span className="sr-only"> checking</span>
          </span>
        )}
        {totalUnseen > 0 && (
          <span
            title={`${totalUnseen} new releases across saved searches`}
            className="inline-flex items-center justify-center h-5 px-1.5 rounded-full text-[10px] font-bold font-mono tabular-nums bg-badge-success-soft text-badge-success-soft-foreground border border-badge-success-soft-border"
          >
            +{totalUnseen}
            <span className="sr-only"> new</span>
          </span>
        )}
        <ChevronDown
          className={`h-3.5 w-3.5 text-muted-foreground transition-transform hidden sm:inline ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </PopoverTriggerButton>

      <LazyPopoverDialog
        open={open}
        keepMounted={!watchlist && batchProgress.running}
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        id={popoverId}
        placement="bottom"
        align="right"
        ariaLabel="Saved searches"
        loadingMessage="Loading saved searches..."
        className="w-80 sm:w-96 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-background shadow-xl z-40 overflow-x-hidden animate-in fade-in duration-150"
      >
        <SavedSearchesPopoverBody
          onClose={() => setOpen(false)}
          triggerRef={triggerRef}
          savedSearches={savedSearches}
          onApplySavedSearch={onApplySavedSearch}
          onUpdateSavedSearch={onUpdateSavedSearch}
          onDeleteSavedSearch={onDeleteSavedSearch}
          onRecordSavedSearchCheck={onRecordSavedSearchCheck}
          onRecordSavedSearchChecksBatch={onRecordSavedSearchChecksBatch}
          watchlist={watchlist}
          onBatchProgressChange={handleBatchProgressChange}
          canUpdateCurrentFilters={canUpdateCurrentFilters}
          onGetCurrentSearchState={onGetCurrentSearchState}
        />
      </LazyPopoverDialog>
    </div>
  );
}
