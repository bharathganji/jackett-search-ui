import { useEffect, useRef } from "react";

import {
  MobileSortModal,
  type SortOption,
} from "@/components/ui/MobileSortModal";
import type { SortDirection, SortField } from "@/hooks/useUrlSearchState";

const MOBILE_SORT_OPTIONS: SortOption[] = [
  { key: "BestMatch", label: "Best Match" },
  { key: "Seeders", label: "Seeds" },
  { key: "Size", label: "Size" },
  { key: "Title", label: "Title" },
  { key: "Relevance", label: "Relevance" },
  { key: "PublishDate", label: "Age" },
];

interface MobileSortBarProps {
  allVisibleSelected: boolean;
  someVisibleSelected: boolean;
  onToggleSelectAll: () => void;
  sortField: SortField;
  sortDirection: SortDirection;
  onSortSelect: (field: SortField, direction: SortDirection) => void;
}

export function MobileSortBar({
  allVisibleSelected,
  someVisibleSelected,
  onToggleSelectAll,
  sortField,
  sortDirection,
  onSortSelect,
}: MobileSortBarProps) {
  const mobileSelectAllRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mobileSelectAllRef.current) {
      mobileSelectAllRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  const mobileSortLabel =
    MOBILE_SORT_OPTIONS.find((opt) => opt.key === sortField)?.label ??
    sortField;

  return (
    <div className="flex justify-between items-center gap-2 px-3 py-2 border-b border-border/40 bg-muted/20">
      <label className="inline-flex items-center gap-2 min-h-[36px] cursor-pointer text-xs font-semibold text-foreground">
        <input
          ref={mobileSelectAllRef}
          type="checkbox"
          checked={allVisibleSelected}
          onChange={onToggleSelectAll}
          aria-label="Select all visible results"
          className="h-4 w-4 rounded border-2 border-muted-foreground/80 accent-primary cursor-pointer"
        />
        <span>Select all</span>
      </label>

      <div className="flex items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Sort: <strong className="text-foreground">{mobileSortLabel}</strong> (
          {sortDirection.toUpperCase()})
        </span>
        <MobileSortModal
          currentSort={sortField}
          currentDirection={sortDirection}
          onSort={(f, d) => onSortSelect(f as SortField, d)}
          options={MOBILE_SORT_OPTIONS}
        />
      </div>
    </div>
  );
}
