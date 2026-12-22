import {
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import { Check, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopoverDialog } from "@/components/ui/popover-dialog";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type {
  SavedSearchRecipe,
  UpdateSavedSearchPatch,
} from "@/hooks/useSavedSearches";
import type { UrlSearchState } from "@/hooks/useUrlSearchState";
import {
  type RecordSavedSearchCheckFn,
  type RecordSavedSearchChecksBatchFn,
  useWatchlistBatchRunner,
} from "@/hooks/useWatchlistBatchRunner";

import {
  SavedSearchRecipeRow,
  getSavedSearchSubtitle,
} from "./SavedSearchRecipeRow";
import { SavedSearchRunnerBar } from "./SavedSearchRunnerBar";

export interface SavedSearchesPopoverBodyProps {
  open: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
  popoverId: string;
  savedSearches: SavedSearchRecipe[];
  onApplySavedSearch: (recipe: SavedSearchRecipe) => void;
  onUpdateSavedSearch?:
    ((id: string, patch: UpdateSavedSearchPatch) => void) | undefined;
  onDeleteSavedSearch: (id: string) => void;
  onRecordSavedSearchCheck?: RecordSavedSearchCheckFn | undefined;
  onRecordSavedSearchChecksBatch?: RecordSavedSearchChecksBatchFn | undefined;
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

const parseCommaTags = (raw: string): string[] =>
  raw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

export function SavedSearchesPopoverBody({
  open,
  onClose,
  triggerRef,
  popoverId,
  savedSearches,
  onApplySavedSearch,
  onUpdateSavedSearch,
  onDeleteSavedSearch,
  onRecordSavedSearchCheck,
  onRecordSavedSearchChecksBatch,
  onBatchProgressChange,
  canUpdateCurrentFilters = false,
  onGetCurrentSearchState,
}: SavedSearchesPopoverBodyProps) {
  const runner = useWatchlistBatchRunner(
    onRecordSavedSearchCheck,
    onRecordSavedSearchChecksBatch
  );
  const canCheckWatchlist = Boolean(
    onRecordSavedSearchCheck || onRecordSavedSearchChecksBatch
  );
  useEffect(() => {
    onBatchProgressChange?.({
      running: runner.running,
      completed: runner.completed,
      total: runner.total,
    });
  }, [onBatchProgressChange, runner.completed, runner.running, runner.total]);
  const [searchText, setSearchText] = useState("");
  const [selectedCollection, setSelectedCollection] = useState<string | null>(
    null
  );
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editCollection, setEditCollection] = useState("");
  const [editTags, setEditTags] = useState("");
  const [updateWithCurrentFilters, setUpdateWithCurrentFilters] =
    useState(false);

  const panelContentRef = useRef<HTMLDivElement>(null);
  const deleteBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const editBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const editCollectionListId = useId();
  const { scheduleListFocus, restoreFocus } = useFocusRestoration();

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

  const visibleSearches = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return savedSearches.filter((recipe) => {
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
  }, [savedSearches, searchText, selectedCollection, selectedTag]);

  deleteBtnRefs.current.length = visibleSearches.length;
  editBtnRefs.current.length = visibleSearches.length;

  const startEditing = useCallback((recipe: SavedSearchRecipe) => {
    setEditingId(recipe.id);
    setEditName(recipe.name);
    setEditCollection(recipe.collection ?? "");
    setEditTags((recipe.tags ?? []).join(", "));
    setUpdateWithCurrentFilters(false);
  }, []);

  const cancelEditing = (index: number) => {
    setEditingId(null);
    setUpdateWithCurrentFilters(false);
    restoreFocus(() => editBtnRefs.current[index] ?? panelContentRef.current);
  };

  const handleSaveEdit = (recipe: SavedSearchRecipe, index: number) => {
    const trimmedName = editName.trim();
    if (!trimmedName || !onUpdateSavedSearch) return;
    const patch: UpdateSavedSearchPatch = {
      name: trimmedName,
      collection: editCollection.trim(),
      tags: parseCommaTags(editTags),
      ...(updateWithCurrentFilters &&
      canUpdateCurrentFilters &&
      onGetCurrentSearchState
        ? { state: onGetCurrentSearchState() }
        : {}),
    };
    onUpdateSavedSearch(recipe.id, patch);
    setEditingId(null);
    setUpdateWithCurrentFilters(false);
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
    <PopoverDialog
      open={open}
      onClose={() => {
        setEditingId(null);
        onClose();
      }}
      triggerRef={triggerRef}
      id={popoverId}
      placement="bottom"
      align="right"
      ariaLabel="Saved searches"
      className="w-80 sm:w-96 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-background shadow-xl z-40 overflow-x-hidden animate-in fade-in duration-150"
    >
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
            <span className="font-semibold text-foreground">Save Search</span>{" "}
            to store reusable filter recipes.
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
              {collections.length > 0 && (
                <div
                  role="group"
                  aria-label="Filter saved searches by collection"
                  className="flex flex-wrap items-center gap-1"
                >
                  <button
                    type="button"
                    aria-pressed={selectedCollection === null}
                    onClick={() => setSelectedCollection(null)}
                    className={`inline-flex items-center justify-center min-h-6 min-w-6 rounded-full px-2 py-0.5 text-[10px] font-semibold border transition-colors ${
                      selectedCollection === null
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-muted-foreground border-border/70"
                    }`}
                  >
                    All
                  </button>
                  {collections.map((col) => (
                    <button
                      key={col}
                      type="button"
                      aria-pressed={selectedCollection === col}
                      onClick={() =>
                        setSelectedCollection((prev) =>
                          prev === col ? null : col
                        )
                      }
                      className={`inline-flex items-center justify-center min-h-6 min-w-6 rounded-full px-2 py-0.5 text-[10px] font-semibold border transition-colors ${
                        selectedCollection === col
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-muted-foreground border-border/70"
                      }`}
                    >
                      {col}
                    </button>
                  ))}
                </div>
              )}
              {allTags.length > 0 && (
                <div
                  role="group"
                  aria-label="Filter saved searches by tag"
                  className="flex flex-wrap items-center gap-1"
                >
                  {allTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={selectedTag === tag}
                      onClick={() =>
                        setSelectedTag((prev) => (prev === tag ? null : tag))
                      }
                      className={`inline-flex items-center justify-center min-h-6 min-w-6 rounded-full px-2 py-0.5 text-[10px] font-medium border transition-colors ${
                        selectedTag === tag
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-secondary/60 text-muted-foreground border-border/60 hover:text-foreground"
                      }`}
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              )}
              {canCheckWatchlist && (
                <SavedSearchRunnerBar
                  visibleCount={visibleSearches.length}
                  selectedCollection={selectedCollection}
                  selectedTag={selectedTag}
                  hasSearchText={searchText.trim().length > 0}
                  running={runner.running}
                  completed={runner.completed}
                  total={runner.total}
                  onRunBatch={() => void runner.runBatch(visibleSearches)}
                  onCancel={runner.cancel}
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
                      <li
                        key={recipe.id}
                        className="px-3 py-2.5 bg-primary/5 space-y-2"
                      >
                        <form
                          className="space-y-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleSaveEdit(recipe, index);
                          }}
                        >
                          <Input
                            size="sm"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            placeholder="Recipe name"
                            aria-label="Edit saved search name"
                            autoFocus
                            className="h-7 text-xs bg-background"
                          />
                          <div className="grid grid-cols-2 gap-1.5">
                            <Input
                              size="sm"
                              value={editCollection}
                              onChange={(e) =>
                                setEditCollection(e.target.value)
                              }
                              list={
                                collections.length > 0
                                  ? editCollectionListId
                                  : undefined
                              }
                              placeholder="Collection"
                              aria-label="Edit saved search collection"
                              className="h-7 text-xs bg-background"
                            />
                            <Input
                              size="sm"
                              value={editTags}
                              onChange={(e) => setEditTags(e.target.value)}
                              placeholder="Tags (comma)"
                              aria-label="Edit saved search tags"
                              className="h-7 text-xs bg-background"
                            />
                          </div>
                          {canUpdateCurrentFilters &&
                            onGetCurrentSearchState && (
                              <label className="flex items-center gap-1.5 text-[11px] text-foreground/90 cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={updateWithCurrentFilters}
                                  onChange={(e) =>
                                    setUpdateWithCurrentFilters(
                                      e.target.checked
                                    )
                                  }
                                  className="rounded border-border text-primary focus:ring-primary"
                                />
                                <span>Update with current filters</span>
                              </label>
                            )}
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => cancelEditing(index)}
                              className="h-6 px-2 text-[11px] gap-1"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                              Cancel
                            </Button>
                            <Button
                              type="submit"
                              size="sm"
                              disabled={!editName.trim()}
                              className="h-6 px-2.5 text-[11px] gap-1"
                            >
                              <Check className="h-3 w-3" aria-hidden="true" />
                              Save
                            </Button>
                          </div>
                        </form>
                      </li>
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
    </PopoverDialog>
  );
}
