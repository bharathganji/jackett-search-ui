import { type RefObject, useId, useMemo, useRef, useState } from "react";

import { Check, Folder, Pencil, Play, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopoverDialog } from "@/components/ui/popover-dialog";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type {
  SavedSearchRecipe,
  UpdateSavedSearchPatch,
} from "@/hooks/useSavedSearches";
import type { UrlSearchState } from "@/hooks/useUrlSearchState";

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
  canUpdateCurrentFilters?: boolean | undefined;
  onGetCurrentSearchState?: (() => UrlSearchState) | undefined;
}

function parseCommaTags(raw: string): string[] {
  return raw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

export function SavedSearchesPopoverBody({
  open,
  onClose,
  triggerRef,
  popoverId,
  savedSearches,
  onApplySavedSearch,
  onUpdateSavedSearch,
  onDeleteSavedSearch,
  canUpdateCurrentFilters = false,
  onGetCurrentSearchState,
}: SavedSearchesPopoverBodyProps) {
  const [searchText, setSearchText] = useState("");
  const [selectedCollection, setSelectedCollection] = useState<string | null>(
    null
  );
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

  const collections = useMemo(() => {
    const names = new Set<string>();
    for (const recipe of savedSearches) {
      if (recipe.collection) names.add(recipe.collection);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [savedSearches]);

  const visibleSearches = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return savedSearches.filter((recipe) => {
      if (selectedCollection && recipe.collection !== selectedCollection) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        recipe.name,
        recipe.state.q,
        recipe.collection ?? "",
        ...(recipe.tags ?? []),
        recipe.state.structured?.imdbId ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [savedSearches, searchText, selectedCollection]);

  deleteBtnRefs.current.length = visibleSearches.length;
  editBtnRefs.current.length = visibleSearches.length;

  const startEditing = (recipe: SavedSearchRecipe) => {
    setEditingId(recipe.id);
    setEditName(recipe.name);
    setEditCollection(recipe.collection ?? "");
    setEditTags((recipe.tags ?? []).join(", "));
    setUpdateWithCurrentFilters(false);
  };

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
    };
    if (
      updateWithCurrentFilters &&
      canUpdateCurrentFilters &&
      onGetCurrentSearchState
    ) {
      patch.state = onGetCurrentSearchState();
    }
    onUpdateSavedSearch(recipe.id, patch);
    setEditingId(null);
    setUpdateWithCurrentFilters(false);
    restoreFocus(() => editBtnRefs.current[index] ?? panelContentRef.current);
  };

  const handleDeleteClick = (id: string, index: number) => {
    if (editingId === id) {
      setEditingId(null);
    }
    onDeleteSavedSearch(id);
    scheduleListFocus(
      () => deleteBtnRefs.current,
      index,
      () => [panelContentRef.current, triggerRef.current]
    );
  };

  return (
    <PopoverDialog
      open={open}
      onClose={() => {
        setEditingId(null);
        onClose();
      }}
      triggerRef={triggerRef}
      id={popoverId}
      ariaLabel="Saved searches"
      className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-background shadow-xl z-40 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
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
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border transition-colors ${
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
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border transition-colors ${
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
                  const isEditing = editingId === recipe.id;
                  const subtitle =
                    recipe.state.q ||
                    recipe.state.structured?.imdbId ||
                    (recipe.state.structured?.tmdbId
                      ? `TMDb #${recipe.state.structured.tmdbId}`
                      : recipe.state.structured?.tvdbId
                        ? `TVDB #${recipe.state.structured.tvdbId}`
                        : recipe.state.mode === "browse"
                          ? "Browse Latest"
                          : "Structured query");

                  if (isEditing) {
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
                    <li
                      key={recipe.id}
                      className="flex items-center justify-between gap-1.5 px-3 py-2 hover:bg-muted/50 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onApplySavedSearch(recipe);
                        }}
                        className="flex-1 min-w-0 text-left flex items-center gap-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Play
                          className="h-3.5 w-3.5 text-primary shrink-0"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-semibold text-foreground truncate">
                              {recipe.name}
                            </p>
                            {recipe.collection && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-primary/10 text-primary px-1.5 py-0.2 text-[10px] font-semibold shrink-0">
                                <Folder
                                  className="h-2.5 w-2.5"
                                  aria-hidden="true"
                                />
                                {recipe.collection}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {subtitle}
                          </p>
                          {recipe.tags && recipe.tags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1 mt-0.5">
                              {recipe.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded bg-secondary px-1.5 py-0 text-[10px] font-medium text-muted-foreground"
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </button>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {onUpdateSavedSearch && (
                          <Button
                            ref={(el) => {
                              editBtnRefs.current[index] = el;
                            }}
                            type="button"
                            variant="ghost"
                            size="minIcon"
                            aria-label={`Edit saved search ${recipe.name}`}
                            onClick={() => startEditing(recipe)}
                            className="text-muted-foreground hover:text-primary hover:bg-primary/10 shrink-0"
                          >
                            <Pencil
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </Button>
                        )}
                        <Button
                          ref={(el) => {
                            deleteBtnRefs.current[index] = el;
                          }}
                          type="button"
                          variant="ghost"
                          size="minIcon"
                          aria-label={`Delete saved search ${recipe.name}`}
                          onClick={() => handleDeleteClick(recipe.id, index)}
                          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </li>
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
