import { FilterX, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";

interface EmptyFilterStateProps {
  totalUnfilteredCount: number;
  filterText: string;
  selectedIndexerCount: number;
  hasFacetFilters: boolean;
  onClearTextFilter: () => void;
  onClearFacetFilters: () => void;
  onClearIndexerFilters: () => void;
  onClearAllFilters: () => void;
}

export function EmptyFilterState({
  totalUnfilteredCount,
  filterText,
  selectedIndexerCount,
  hasFacetFilters,
  onClearTextFilter,
  onClearFacetFilters,
  onClearIndexerFilters,
  onClearAllFilters,
}: EmptyFilterStateProps) {
  const hasText = filterText.trim().length > 0;
  const hasIndexers = selectedIndexerCount > 0;

  const activeCriteria: string[] = [];
  if (hasText) {
    activeCriteria.push(`text "${filterText.trim()}"`);
  }
  if (hasFacetFilters) {
    activeCriteria.push("active facet filters");
  }
  if (hasIndexers) {
    activeCriteria.push(
      `${selectedIndexerCount} indexer${selectedIndexerCount === 1 ? "" : "s"}`
    );
  }

  return (
    <div className="flex flex-col items-center justify-center text-center px-6 py-16 min-h-[320px] gap-4">
      <div className="p-3 rounded-2xl bg-muted/60 border border-border/60 text-muted-foreground">
        <FilterX className="h-6 w-6" aria-hidden="true" />
      </div>

      <div className="space-y-1.5 max-w-md">
        <h3 className="text-base font-bold text-foreground">
          No results match your current filters
        </h3>
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">
            {totalUnfilteredCount.toLocaleString()}
          </span>{" "}
          matching result{totalUnfilteredCount === 1 ? "" : "s"}{" "}
          {totalUnfilteredCount === 1 ? "is" : "are"} hidden by{" "}
          {activeCriteria.length > 0
            ? activeCriteria.join(", ")
            : "your active filters"}
          .
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
        {hasText && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full h-9 px-4 text-xs font-semibold"
            onClick={onClearTextFilter}
          >
            Clear text filter
          </Button>
        )}

        {hasFacetFilters && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full h-9 px-4 text-xs font-semibold"
            onClick={onClearFacetFilters}
          >
            Clear facet filters
          </Button>
        )}

        {hasIndexers && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full h-9 px-4 text-xs font-semibold"
            onClick={onClearIndexerFilters}
          >
            Clear indexer filters
          </Button>
        )}

        <Button
          type="button"
          variant="default"
          size="sm"
          className="rounded-full h-9 px-4 text-xs font-semibold"
          onClick={onClearAllFilters}
        >
          <RotateCcw className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
          Clear all filters
        </Button>
      </div>
    </div>
  );
}
