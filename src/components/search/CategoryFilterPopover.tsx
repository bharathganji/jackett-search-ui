import { type RefObject, Suspense, lazy, useMemo, useRef } from "react";

import { ChevronDown, Tag, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PopoverTriggerButton } from "@/components/ui/popover-trigger";
import { buildCategoryLabelMap } from "@/lib/indexerApi";
import { getTorznabCategoryLabel } from "@/lib/torznabCategories";
import type { Indexer } from "@/types/indexer";

const loadCategoryFilterPopoverBody = () =>
  import("./CategoryFilterPopoverBody").then((m) => ({
    default: m.CategoryFilterPopoverBody,
  }));
const CategoryFilterPopoverBody = lazy(loadCategoryFilterPopoverBody);

interface CategoryFilterPopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  popoverId: string;
  triggerRef: RefObject<HTMLButtonElement | null>;
  selectedCategories: number[];
  onToggleCategory: (catId: number) => void;
  onClearFromPopover: (
    filterInputRef: RefObject<HTMLInputElement | null>
  ) => void;
  indexers?: Indexer[] | undefined;
}

export function CategoryFilterPopover({
  open,
  onOpenChange,
  popoverId,
  triggerRef,
  selectedCategories,
  onToggleCategory,
  onClearFromPopover,
  indexers,
}: CategoryFilterPopoverProps) {
  const categoryLabelMap = useMemo(
    () => buildCategoryLabelMap(indexers),
    [indexers]
  );

  const categoryButtonLabel = useMemo(() => {
    if (selectedCategories.length === 0) return "All Categories";
    if (selectedCategories.length === 1) {
      return getTorznabCategoryLabel(selectedCategories[0]!, categoryLabelMap);
    }
    return `${selectedCategories.length} Categories`;
  }, [categoryLabelMap, selectedCategories]);

  return (
    <div className="relative sm:w-auto w-full">
      <PopoverTriggerButton
        ref={triggerRef}
        open={open}
        controlsId={popoverId}
        variant="outline"
        onClick={() => onOpenChange(!open)}
        onMouseEnter={() => void loadCategoryFilterPopoverBody()}
        onFocus={() => void loadCategoryFilterPopoverBody()}
        className={`flex items-center justify-between gap-2 w-full sm:w-auto h-14 pl-4 pr-3.5 rounded-full border bg-background/80 text-sm font-semibold text-foreground shadow-sm transition-all cursor-pointer ${
          selectedCategories.length > 0
            ? "border-primary/60 bg-primary/5"
            : "border-control-border"
        }`}
      >
        <span className="relative flex items-center gap-2 truncate">
          <Tag
            className="h-4 w-4 text-muted-foreground shrink-0"
            aria-hidden="true"
          />
          <span className="truncate max-w-[160px]">{categoryButtonLabel}</span>
          <span className="sr-only"> search categories</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </PopoverTriggerButton>

      {open && (
        <Suspense fallback={null}>
          <CategoryFilterPopoverBody
            open={open}
            onOpenChange={onOpenChange}
            popoverId={popoverId}
            triggerRef={triggerRef}
            selectedCategories={selectedCategories}
            onToggleCategory={onToggleCategory}
            onClearFromPopover={onClearFromPopover}
            indexers={indexers}
          />
        </Suspense>
      )}
    </div>
  );
}

interface ActiveCategoryChipsProps {
  selectedCategories: number[];
  onRemoveChip: (
    catId: number,
    index: number,
    chipRefs: Array<HTMLButtonElement | null>
  ) => void;
  onClearAll: () => void;
  indexers?: Indexer[] | undefined;
}

export function ActiveCategoryChips({
  selectedCategories,
  onRemoveChip,
  onClearAll,
  indexers,
}: ActiveCategoryChipsProps) {
  const activeCatChipRefs = useRef<Array<HTMLButtonElement | null>>([]);
  activeCatChipRefs.current.length = selectedCategories.length;

  const categoryLabelMap = useMemo(
    () => buildCategoryLabelMap(indexers),
    [indexers]
  );

  if (selectedCategories.length === 0) return null;

  return (
    <div
      role="group"
      aria-label="Active search categories"
      className="flex flex-wrap items-center gap-1.5 px-1"
    >
      {selectedCategories.map((catId, index) => {
        const label = getTorznabCategoryLabel(catId, categoryLabelMap);
        return (
          <span
            key={catId}
            className="inline-flex items-center gap-1 rounded-full bg-badge-info text-badge-info-foreground border border-badge-info-border pl-2.5 pr-1 py-0.5 text-xs font-semibold"
          >
            <span>
              {label} ({catId})
            </span>
            <Button
              ref={(el) => {
                activeCatChipRefs.current[index] = el;
              }}
              type="button"
              variant="ghost"
              size="minIcon"
              aria-label={`Remove category ${label}`}
              onClick={() =>
                onRemoveChip(catId, index, activeCatChipRefs.current)
              }
              className="rounded-full text-badge-info-foreground hover:bg-badge-info-border/30 hover:text-badge-info-foreground"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </Button>
          </span>
        );
      })}

      {selectedCategories.length >= 2 && (
        <button
          type="button"
          onClick={onClearAll}
          className="text-xs font-semibold text-muted-foreground hover:text-destructive px-2 py-0.5 rounded-full transition-colors"
        >
          Clear all
        </button>
      )}
    </div>
  );
}
