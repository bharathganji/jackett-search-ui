import { type RefObject, useMemo, useRef, useState } from "react";

import { ChevronDown, Tag, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopoverDialog } from "@/components/ui/popover-dialog";
import { PopoverTriggerButton } from "@/components/ui/popover-trigger";
import {
  MAX_TORZNAB_CATEGORIES,
  TORZNAB_CATEGORY_GROUPS,
  getTorznabCategoryLabel,
} from "@/types/search";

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
}

export function CategoryFilterPopover({
  open,
  onOpenChange,
  popoverId,
  triggerRef,
  selectedCategories,
  onToggleCategory,
  onClearFromPopover,
}: CategoryFilterPopoverProps) {
  const [catFilter, setCatFilter] = useState("");
  const catFilterInputRef = useRef<HTMLInputElement | null>(null);

  const filteredCategoryGroups = useMemo(() => {
    const needle = catFilter.trim().toLowerCase();
    if (!needle) return TORZNAB_CATEGORY_GROUPS;
    return TORZNAB_CATEGORY_GROUPS.map((group) => {
      const parentMatches =
        group.label.toLowerCase().includes(needle) ||
        String(group.id).includes(needle);
      const matchingSubs = group.subcategories.filter(
        (sub) =>
          sub.label.toLowerCase().includes(needle) ||
          String(sub.id).includes(needle)
      );
      if (!parentMatches && matchingSubs.length === 0) return null;
      return {
        ...group,
        subcategories: parentMatches ? group.subcategories : matchingSubs,
      };
    }).filter((g): g is (typeof TORZNAB_CATEGORY_GROUPS)[number] => g !== null);
  }, [catFilter]);

  const categoryButtonLabel = useMemo(() => {
    if (selectedCategories.length === 0) return "All Categories";
    if (selectedCategories.length === 1) {
      return getTorznabCategoryLabel(selectedCategories[0]!);
    }
    return `${selectedCategories.length} Categories`;
  }, [selectedCategories]);

  return (
    <div className="relative sm:w-auto w-full">
      <PopoverTriggerButton
        ref={triggerRef}
        open={open}
        controlsId={popoverId}
        variant="outline"
        onClick={() => onOpenChange(!open)}
        className={`flex items-center justify-between gap-2 w-full sm:w-auto h-14 pl-4 pr-3.5 rounded-full border bg-background/80 text-sm font-semibold text-foreground shadow-sm transition-all focus-visible:ring-4 focus-visible:ring-ring/20 focus-visible:border-ring cursor-pointer ${
          selectedCategories.length > 0
            ? "border-primary/60 bg-primary/5"
            : "border-input"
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

      <PopoverDialog
        open={open}
        onClose={() => onOpenChange(false)}
        triggerRef={triggerRef}
        initialFocusRef={catFilterInputRef}
        id={popoverId}
        ariaLabel="Select Torznab categories"
        className="absolute right-0 mt-2 w-full sm:w-80 rounded-2xl border border-border bg-background shadow-2xl z-40 p-3 space-y-2.5 animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Torznab Categories ({selectedCategories.length}/
            {MAX_TORZNAB_CATEGORIES})
          </span>
          {selectedCategories.length > 0 && (
            <button
              type="button"
              onClick={() => onClearFromPopover(catFilterInputRef)}
              className="text-xs font-semibold text-destructive hover:underline"
            >
              Clear all
            </button>
          )}
        </div>

        <Input
          ref={catFilterInputRef}
          type="text"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          placeholder="Filter categories (e.g. UHD, Anime, 2045)..."
          aria-label="Filter categories"
          className="h-8 text-xs rounded-lg"
        />

        <div className="max-h-64 overflow-y-auto pr-1 space-y-2.5">
          {filteredCategoryGroups.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">
              No matching categories
            </p>
          ) : (
            filteredCategoryGroups.map((group) => {
              const parentChecked = selectedCategories.includes(group.id);
              return (
                <div key={group.id} className="space-y-1">
                  <label className="flex items-center gap-2 min-h-7 px-1.5 py-1 rounded-md hover:bg-muted/50 cursor-pointer text-xs font-bold text-foreground">
                    <input
                      type="checkbox"
                      checked={parentChecked}
                      onChange={() => onToggleCategory(group.id)}
                      aria-label={group.label}
                      className="h-4 w-4 rounded accent-primary cursor-pointer"
                    />
                    <span>{group.label}</span>
                    <span className="ml-auto text-[10px] font-mono text-muted-foreground">
                      {group.id}
                    </span>
                  </label>
                  <div className="pl-5 grid grid-cols-1 gap-0.5">
                    {group.subcategories.map((sub) => {
                      const subChecked = selectedCategories.includes(sub.id);
                      return (
                        <label
                          key={sub.id}
                          className="flex items-center gap-2 min-h-7 px-1.5 py-1 rounded-md hover:bg-muted/50 cursor-pointer text-xs text-foreground/85"
                        >
                          <input
                            type="checkbox"
                            checked={subChecked}
                            onChange={() => onToggleCategory(sub.id)}
                            aria-label={sub.label}
                            className="h-4 w-4 rounded accent-primary cursor-pointer"
                          />
                          <span className="truncate">{sub.label}</span>
                          <span className="ml-auto text-[10px] font-mono text-muted-foreground">
                            {sub.id}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </PopoverDialog>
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
}

export function ActiveCategoryChips({
  selectedCategories,
  onRemoveChip,
  onClearAll,
}: ActiveCategoryChipsProps) {
  const activeCatChipRefs = useRef<Array<HTMLButtonElement | null>>([]);
  activeCatChipRefs.current.length = selectedCategories.length;

  if (selectedCategories.length === 0) return null;

  return (
    <div
      role="group"
      aria-label="Active search categories"
      className="flex flex-wrap items-center gap-1.5 px-1"
    >
      {selectedCategories.map((catId, index) => {
        const label = getTorznabCategoryLabel(catId);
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
