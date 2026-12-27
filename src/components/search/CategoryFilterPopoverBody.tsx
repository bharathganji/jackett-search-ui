import { type RefObject, useMemo, useRef, useState } from "react";

import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  type DynamicCategoryGroup,
  buildCategoryLabelMap,
  buildDynamicCategoryGroups,
} from "@/lib/indexerApi";
import {
  MAX_TORZNAB_CATEGORIES,
  getTorznabCategoryLabel,
} from "@/lib/torznabCategories";
import type { Indexer } from "@/types/indexer";

export interface CategoryFilterPopoverBodyProps {
  selectedCategories: number[];
  onToggleCategory: (catId: number) => void;
  onClearFromPopover: (
    filterInputRef: RefObject<HTMLInputElement | null>
  ) => void;
  catFilterInputRef: RefObject<HTMLInputElement | null>;
  indexers?: Indexer[] | undefined;
}

export function CategoryFilterPopoverBody({
  selectedCategories,
  onToggleCategory,
  onClearFromPopover,
  catFilterInputRef,
  indexers,
}: CategoryFilterPopoverBodyProps) {
  const [catFilter, setCatFilter] = useState("");

  const dynamicGroups = useMemo(
    () => buildDynamicCategoryGroups(indexers),
    [indexers]
  );

  const filteredCategoryGroups = useMemo(() => {
    const needle = catFilter.trim().toLowerCase();
    if (!needle) return dynamicGroups;
    return dynamicGroups
      .map((group) => {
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
      })
      .filter((g): g is DynamicCategoryGroup => g !== null);
  }, [catFilter, dynamicGroups]);

  return (
    <>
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

      <div className="flex-1 min-h-0 max-h-64 overflow-y-auto overscroll-contain pr-1 space-y-2.5">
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
                  <span className="ml-auto text-[10px] font-mono text-muted-foreground whitespace-nowrap">
                    {group.id}
                    {typeof group.indexerCount === "number" && (
                      <span>
                        {" "}
                        · {group.indexerCount} indexer
                        {group.indexerCount === 1 ? "" : "s"}
                      </span>
                    )}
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
                        <span className="ml-auto text-[10px] font-mono text-muted-foreground whitespace-nowrap">
                          {sub.id}
                          {typeof sub.indexerCount === "number" && (
                            <span>
                              {" "}
                              · {sub.indexerCount} indexer
                              {sub.indexerCount === 1 ? "" : "s"}
                            </span>
                          )}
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
    </>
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
