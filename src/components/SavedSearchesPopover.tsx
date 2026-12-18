import { useId, useMemo, useRef, useState } from "react";

import { BookmarkCheck, ChevronDown, Folder, Play, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopoverDialog } from "@/components/ui/popover-dialog";
import { PopoverTriggerButton } from "@/components/ui/popover-trigger";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";

interface SavedSearchesPopoverProps {
  savedSearches: SavedSearchRecipe[];
  onApplySavedSearch: (recipe: SavedSearchRecipe) => void;
  onDeleteSavedSearch: (id: string) => void;
}

export function SavedSearchesPopover({
  savedSearches,
  onApplySavedSearch,
  onDeleteSavedSearch,
}: SavedSearchesPopoverProps) {
  const [open, setOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [selectedCollection, setSelectedCollection] = useState<string | null>(
    null
  );
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelContentRef = useRef<HTMLDivElement>(null);
  const deleteBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const popoverId = useId();
  const { scheduleListFocus } = useFocusRestoration();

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

  const handleDeleteClick = (id: string, index: number) => {
    onDeleteSavedSearch(id);
    scheduleListFocus(
      () => deleteBtnRefs.current,
      index,
      () => [panelContentRef.current, triggerRef.current]
    );
  };

  return (
    <div className="relative">
      <PopoverTriggerButton
        ref={triggerRef}
        open={open}
        controlsId={popoverId}
        variant="outline"
        size="sm"
        onClick={() => setOpen((prev) => !prev)}
        className="relative h-9 px-3 rounded-full border-border/80 bg-background hover:bg-primary/5 hover:border-primary/50 gap-1.5 shadow-sm"
      >
        <BookmarkCheck
          className={`h-4 w-4 ${savedSearches.length > 0 ? "text-primary" : "text-muted-foreground"}`}
          aria-hidden="true"
        />
        <span className="text-xs font-semibold sr-only md:not-sr-only md:inline">
          Searches
        </span>
        <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold font-mono tabular-nums bg-primary/10 text-primary">
          {savedSearches.length}
        </span>
        <span className="sr-only"> saved</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-muted-foreground transition-transform hidden sm:inline ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </PopoverTriggerButton>

      <PopoverDialog
        open={open}
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        id={popoverId}
        ariaLabel="Saved searches"
        className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-background shadow-xl z-40 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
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

              {visibleSearches.length === 0 ? (
                <div className="px-4 py-5 text-center text-xs text-muted-foreground">
                  No saved searches match your filter.
                </div>
              ) : (
                <ul className="max-h-80 overflow-y-auto divide-y divide-border/40 py-1">
                  {visibleSearches.map((recipe, index) => {
                    const subtitle =
                      recipe.state.q ||
                      recipe.state.structured?.imdbId ||
                      (recipe.state.structured?.tmdbId
                        ? `TMDb #${recipe.state.structured.tmdbId}`
                        : recipe.state.structured?.tvdbId
                          ? `TVDB #${recipe.state.structured.tvdbId}`
                          : "Structured query");
                    return (
                      <li
                        key={recipe.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-muted/50 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            onApplySavedSearch(recipe);
                          }}
                          className="flex-1 min-w-0 text-left flex items-center gap-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Play
                            className="h-3.5 w-3.5 text-primary shrink-0"
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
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
                          </div>
                        </button>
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
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>
      </PopoverDialog>
    </div>
  );
}
