import {
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import { Input } from "@/components/ui/input";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type {
  SavedSearchRecipe,
  UpdateSavedSearchPatch,
} from "@/hooks/useSavedSearches";
import type { UrlSearchState } from "@/hooks/useUrlSearchState";
import type { WatchlistControllerState } from "@/hooks/useWatchlistAutoPolling";
import {
  type RecordSavedSearchCheckFn,
  type RecordSavedSearchChecksBatchFn,
  useWatchlistBatchRunner,
} from "@/hooks/useWatchlistBatchRunner";

import { SavedSearchEditForm } from "./SavedSearchEditForm";
import { SavedSearchFilterChips } from "./SavedSearchFilterChips";
import {
  SavedSearchRecipeRow,
  getSavedSearchSubtitle,
} from "./SavedSearchRecipeRow";
import { SavedSearchRunnerBar } from "./SavedSearchRunnerBar";

export interface SavedSearchesPopoverBodyProps {
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
  savedSearches: SavedSearchRecipe[];
  onApplySavedSearch: (recipe: SavedSearchRecipe) => void;
  onUpdateSavedSearch?:
    ((id: string, patch: UpdateSavedSearchPatch) => void) | undefined;
  onDeleteSavedSearch: (id: string) => void;
  onRecordSavedSearchCheck?: RecordSavedSearchCheckFn | undefined;
  onRecordSavedSearchChecksBatch?: RecordSavedSearchChecksBatchFn | undefined;
  watchlist?: WatchlistControllerState | undefined;
  onBatchProgressChange?:
    | ((progress: {
        running: boolean;
        completed: number;
        total: number;
      }) => void)
    | undefined;
  canUpdateCurrentFilters?: boolean | undefined;
  onGetCurrentSearchState?: (() => UrlSearchState) | undefined;
}

export function SavedSearchesPopoverBody({
  onClose,
  triggerRef,
  savedSearches,
  onApplySavedSearch,
  onUpdateSavedSearch,
  onDeleteSavedSearch,
  onRecordSavedSearchCheck,
  onRecordSavedSearchChecksBatch,
  watchlist,
  onBatchProgressChange,
  canUpdateCurrentFilters = false,
  onGetCurrentSearchState,
}: SavedSearchesPopoverBodyProps) {
  const [searchText, setSearchText] = useState("");
  const [selectedCollection, setSelectedCollection] = useState<string | null>(
    null
  );
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [unseenOnly, setUnseenOnly] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const panelContentRef = useRef<HTMLDivElement>(null);
  const deleteBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const editBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const editCollectionListId = useId();
  const { scheduleListFocus, restoreFocus } = useFocusRestoration();

  const localRunner = useWatchlistBatchRunner(
    onRecordSavedSearchCheck,
    onRecordSavedSearchChecksBatch
  );
  const runner = watchlist ?? localRunner;
  const canCheckWatchlist = Boolean(
    watchlist || onRecordSavedSearchCheck || onRecordSavedSearchChecksBatch
  );

  useEffect(() => {
    if (watchlist) return;
    onBatchProgressChange?.({
      running: localRunner.running,
      completed: localRunner.completed,
      total: localRunner.total,
    });
  }, [
    localRunner.completed,
    localRunner.running,
    localRunner.total,
    onBatchProgressChange,
    watchlist,
  ]);

  const { collections, allTags } = useMemo(() => {
    const names = new Set<string>();
    const tagSet = new Set<string>();
    for (const recipe of savedSearches) {
      if (recipe.collection) names.add(recipe.collection);
      for (const tag of recipe.tags ?? []) tagSet.add(tag);
    }
    return {
      collections: Array.from(names).sort((a, b) => a.localeCompare(b)),
      allTags: Array.from(tagSet).sort((a, b) => a.localeCompare(b)),
    };
  }, [savedSearches]);

  const unseenRecipeCount = useMemo(
    () => savedSearches.filter((r) => (r.lastUnseenCount ?? 0) > 0).length,
    [savedSearches]
  );

  const visibleSearches = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return savedSearches.filter((recipe) => {
      if (unseenOnly && (recipe.lastUnseenCount ?? 0) <= 0) return false;
      if (selectedCollection && recipe.collection !== selectedCollection)
        return false;
      if (selectedTag && !(recipe.tags ?? []).includes(selectedTag))
        return false;
      if (!q) return true;
      return [
        recipe.name,
        recipe.state.q,
        recipe.collection ?? "",
        ...(recipe.tags ?? []),
        recipe.state.structured?.imdbId ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [savedSearches, searchText, selectedCollection, selectedTag, unseenOnly]);

  deleteBtnRefs.current.length = visibleSearches.length;
  editBtnRefs.current.length = visibleSearches.length;

  const startEditing = useCallback((recipe: SavedSearchRecipe) => {
    setEditingId(recipe.id);
  }, []);

  const cancelEditing = (index: number) => {
    setEditingId(null);
    restoreFocus(() => editBtnRefs.current[index] ?? panelContentRef.current);
  };

  const handleSaveEdit = (
    recipe: SavedSearchRecipe,
    index: number,
    patch: UpdateSavedSearchPatch
  ) => {
    if (!onUpdateSavedSearch) return;
    onUpdateSavedSearch(recipe.id, patch);
    setEditingId(null);
    restoreFocus(() => editBtnRefs.current[index] ?? panelContentRef.current);
  };

  const handleDeleteClick = useCallback(
    (id: string, index: number) => {
      setEditingId((prev) => (prev === id ? null : prev));
      onDeleteSavedSearch(id);
      scheduleListFocus(
        () => deleteBtnRefs.current,
        index,
        () => [panelContentRef.current, triggerRef.current]
      );
    },
    [onDeleteSavedSearch, scheduleListFocus, triggerRef]
  );

  const handleRegisterEditBtn = useCallback(
    (i: number, el: HTMLButtonElement | null) => {
      editBtnRefs.current[i] = el;
    },
    []
  );
  const handleRegisterDeleteBtn = useCallback(
    (i: number, el: HTMLButtonElement | null) => {
      deleteBtnRefs.current[i] = el;
    },
    []
  );
  const handleApplyRow = useCallback(
    (recipe: SavedSearchRecipe) => {
      onClose();
      onApplySavedSearch(recipe);
    },
    [onApplySavedSearch, onClose]
  );
  const handleRetryRow = useCallback(
    (recipe: SavedSearchRecipe) => {
      void runner.runBatch([recipe]);
    },
    [runner]
  );

  return (
    <div ref={panelContentRef} tabIndex={-1} className="focus:outline-none">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/50 bg-secondary/20">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Saved Searches
        </span>
        <span className="text-[11px] font-mono tabular-nums text-muted-foreground">
          {savedSearches.length} saved
        </span>
      </div>

      {savedSearches.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-muted-foreground">
          No saved searches yet. Run a search and click{" "}
          <span className="font-semibold text-foreground">Save Search</span> to
          store reusable filter recipes.
        </div>
      ) : (
        <>
          <div className="px-3 py-2 border-b border-border/40 space-y-2 bg-secondary/10">
            <Input
              size="sm"
              placeholder="Filter saved searches..."
              aria-label="Filter saved searches"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
            <SavedSearchFilterChips
              collections={collections}
              allTags={allTags}
              selectedCollection={selectedCollection}
              selectedTag={selectedTag}
              unseenOnly={unseenOnly}
              unseenRecipeCount={unseenRecipeCount}
              onSelectCollection={setSelectedCollection}
              onSelectTag={setSelectedTag}
              onToggleUnseenOnly={() => setUnseenOnly((prev) => !prev)}
            />
            {canCheckWatchlist && (
              <SavedSearchRunnerBar
                visibleCount={visibleSearches.length}
                selectedCollection={selectedCollection}
                selectedTag={selectedTag}
                hasSearchText={searchText.trim().length > 0}
                hasUnseenFilter={unseenOnly}
                running={runner.running}
                completed={runner.completed}
                total={runner.total}
                onRunBatch={() => void runner.runBatch(visibleSearches)}
                onCancel={runner.cancel}
                autoCheckInterval={watchlist?.autoCheckInterval}
                onAutoCheckIntervalChange={watchlist?.setAutoCheckInterval}
                browserAlertsEnabled={watchlist?.browserAlertsEnabled}
                notificationPermission={watchlist?.notificationPermission}
                onToggleBrowserAlerts={
                  watchlist
                    ? () => void watchlist.toggleBrowserAlerts()
                    : undefined
                }
                isIncognito={watchlist?.isIncognito}
              />
            )}
          </div>

          {collections.length > 0 && (
            <datalist id={editCollectionListId}>
              {collections.map((col) => (
                <option key={col} value={col} />
              ))}
            </datalist>
          )}

          {visibleSearches.length === 0 ? (
            <div className="px-4 py-5 text-center text-xs text-muted-foreground">
              No saved searches match your filter.
            </div>
          ) : (
            <ul className="max-h-80 overflow-y-auto divide-y divide-border/40 py-1">
              {visibleSearches.map((recipe, index) => {
                const subtitle = getSavedSearchSubtitle(recipe);

                if (editingId === recipe.id) {
                  return (
                    <SavedSearchEditForm
                      key={recipe.id}
                      recipe={recipe}
                      collectionListId={
                        collections.length > 0
                          ? editCollectionListId
                          : undefined
                      }
                      canUpdateCurrentFilters={canUpdateCurrentFilters}
                      onGetCurrentSearchState={onGetCurrentSearchState}
                      onSave={(patch) => handleSaveEdit(recipe, index, patch)}
                      onCancel={() => cancelEditing(index)}
                    />
                  );
                }

                return (
                  <SavedSearchRecipeRow
                    key={recipe.id}
                    recipe={recipe}
                    index={index}
                    subtitle={subtitle}
                    errorText={runner.errorsById[recipe.id]}
                    canRetry={canCheckWatchlist}
                    runnerRunning={runner.running}
                    canEdit={Boolean(onUpdateSavedSearch)}
                    onRegisterEditBtn={handleRegisterEditBtn}
                    onRegisterDeleteBtn={handleRegisterDeleteBtn}
                    onApply={handleApplyRow}
                    onRetry={handleRetryRow}
                    onEdit={startEditing}
                    onDelete={handleDeleteClick}
                  />
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
