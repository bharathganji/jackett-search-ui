import { type RefObject, memo, useCallback, useRef } from "react";

import { Loader2, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { prefetchFuzzySearch } from "@/hooks/useFilteredResults";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";

export interface ResultsFilterInputBarProps {
  filterInput: string;
  onFilterInputChange: (value: string) => void;
  filterInputRef: RefObject<HTMLInputElement | null>;
  isFiltering: boolean;
  isAnyFilterActive: boolean;
  onClearAllFilters: () => void;
  exclusions: string[];
}

function ExclusionChipsRow({
  exclusions,
  exclusionRemoveRefs,
  onRemoveExcludedTerm,
}: {
  exclusions: string[];
  exclusionRemoveRefs: RefObject<Array<HTMLButtonElement | null>>;
  onRemoveExcludedTerm: (term: string, index: number) => void;
}) {
  if (exclusions.length === 0) return null;
  return (
    <div
      role="group"
      aria-label="Excluded filter terms"
      className="flex flex-wrap items-center gap-1.5"
    >
      <span className="text-[11px] font-semibold text-muted-foreground">
        Excluding:
      </span>
      {exclusions.map((term, index) => (
        <span
          key={term}
          className="inline-flex items-center gap-1 rounded-full border border-badge-destructive-soft-border bg-badge-destructive-soft text-badge-destructive-soft-foreground pl-2.5 pr-1 py-0.5 text-[11px] font-semibold font-mono"
        >
          -{term}
          <Button
            ref={(el) => {
              exclusionRemoveRefs.current[index] = el;
            }}
            type="button"
            variant="ghost"
            size="minIcon"
            onClick={() => onRemoveExcludedTerm(term, index)}
            aria-label={`Remove exclusion -${term}`}
            className="rounded-full text-badge-destructive-soft-foreground hover:bg-badge-destructive-soft-hover hover:text-badge-destructive-soft-foreground"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </Button>
        </span>
      ))}
    </div>
  );
}

export const ResultsFilterInputBar = memo(function ResultsFilterInputBar({
  filterInput,
  onFilterInputChange,
  filterInputRef,
  isFiltering,
  isAnyFilterActive,
  onClearAllFilters,
  exclusions,
}: ResultsFilterInputBarProps) {
  const exclusionRemoveRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const { restoreFocus } = useFocusRestoration();

  const handleRemoveExcludedTerm = useCallback(
    (termToRemove: string, index: number) => {
      const lower = termToRemove.toLowerCase();
      const next = filterInput
        .trim()
        .split(/\s+/)
        .filter((tok) =>
          tok.startsWith("-") && tok.length > 1
            ? tok.slice(1).toLowerCase() !== lower
            : true
        )
        .join(" ");
      onFilterInputChange(next);
      restoreFocus(() => {
        const live = exclusionRemoveRefs.current.filter(
          (el): el is HTMLButtonElement => Boolean(el?.isConnected)
        );
        return live[Math.min(index, live.length - 1)] ?? filterInputRef.current;
      });
    },
    [filterInput, filterInputRef, onFilterInputChange, restoreFocus]
  );

  return (
    <>
      <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 items-center">
        <div className="relative w-full group">
          <Input
            ref={filterInputRef}
            placeholder="Fuzzy filter (e.g. '1080p', 'hevc', '-cam')..."
            value={filterInput}
            onFocus={() => void prefetchFuzzySearch().catch(() => undefined)}
            onChange={(e) => onFilterInputChange(e.target.value)}
            aria-label="Fuzzy filter search results"
            className="h-10 pl-10 pr-12 text-sm bg-secondary/30 border-control-border rounded-full transition-all duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-primary shadow-sm"
          />
          <div
            aria-hidden="true"
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors"
          >
            {isFiltering ? (
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
            ) : (
              <Search className="h-4 w-4" />
            )}
          </div>
          {filterInput ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Clear filter text"
              className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 p-0 rounded-full hover:bg-destructive/10 hover:text-destructive"
              onClick={() => {
                onFilterInputChange("");
                filterInputRef.current?.focus();
              }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          ) : (
            <kbd
              aria-hidden="true"
              className="hidden sm:inline-flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-muted-foreground bg-background border border-border rounded pointer-events-none"
            >
              /
            </kbd>
          )}
        </div>

        {isAnyFilterActive && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-10 px-4 text-xs font-bold uppercase tracking-wider text-destructive bg-destructive/5 hover:bg-destructive/15 rounded-full whitespace-nowrap transition-all border border-control-border-destructive w-full sm:w-auto"
            onClick={onClearAllFilters}
          >
            Clear all filters
          </Button>
        )}
      </div>

      <ExclusionChipsRow
        exclusions={exclusions}
        exclusionRemoveRefs={exclusionRemoveRefs}
        onRemoveExcludedTerm={handleRemoveExcludedTerm}
      />
    </>
  );
});
