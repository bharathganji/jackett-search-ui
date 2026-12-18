import { Suspense, lazy, useId, useRef, useState } from "react";

import { BookmarkCheck, ChevronDown } from "lucide-react";

import { PopoverTriggerButton } from "@/components/ui/popover-trigger";
import type {
  SavedSearchRecipe,
  UpdateSavedSearchPatch,
} from "@/hooks/useSavedSearches";
import type { UrlSearchState } from "@/hooks/useUrlSearchState";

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
  canUpdateCurrentFilters?: boolean | undefined;
  onGetCurrentSearchState?: (() => UrlSearchState) | undefined;
}

export function SavedSearchesPopover({
  savedSearches,
  onApplySavedSearch,
  onUpdateSavedSearch,
  onDeleteSavedSearch,
  canUpdateCurrentFilters,
  onGetCurrentSearchState,
}: SavedSearchesPopoverProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();

  const handlePreload = () => {
    void loadSavedSearchesPopoverBody();
  };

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

      {open && (
        <Suspense fallback={null}>
          <SavedSearchesPopoverBody
            open={open}
            onClose={() => setOpen(false)}
            triggerRef={triggerRef}
            popoverId={popoverId}
            savedSearches={savedSearches}
            onApplySavedSearch={onApplySavedSearch}
            onUpdateSavedSearch={onUpdateSavedSearch}
            onDeleteSavedSearch={onDeleteSavedSearch}
            canUpdateCurrentFilters={canUpdateCurrentFilters}
            onGetCurrentSearchState={onGetCurrentSearchState}
          />
        </Suspense>
      )}
    </div>
  );
}
