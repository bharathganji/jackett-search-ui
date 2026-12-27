import { BookmarkCheck, BookmarkPlus, Clock, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { RecentSearchEntry } from "@/hooks/useRecentSearches";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import {
  buildRecentEntryKey,
  formatStructuredSummary,
} from "@/lib/structuredSearchDisplay";

export interface SuggestionItem {
  text: string;
  kind?: "saved" | "recent" | undefined;
  recipe?: SavedSearchRecipe | undefined;
  recentEntry?: RecentSearchEntry | undefined;
  badges?: string[] | undefined;
}

function renderHighlightedMatch(text: string, query: string) {
  const trimmed = query.trim();
  if (!trimmed) return text;
  const lowerText = text.toLowerCase();
  const lowerQuery = trimmed.toLowerCase();
  const idx = lowerText.indexOf(lowerQuery);
  if (idx === -1) return text;

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + trimmed.length);
  const after = text.slice(idx + trimmed.length);
  return (
    <>
      {before}
      <mark className="bg-primary/20 text-foreground font-semibold rounded-sm px-0.5">
        {match}
      </mark>
      {after}
    </>
  );
}

interface SearchSuggestionsGridProps {
  gridId: string;
  query: string;
  suggestions: SuggestionItem[];
  activeRow: number;
  activeCol: 0 | 1 | 2;
  onHoverCell: (row: number, col: 0 | 1 | 2) => void;
  onSelectSuggestion: (item: SuggestionItem) => void;
  onRemoveSuggestion: (item: SuggestionItem) => void;
  onSaveRecentSearch?: ((entry: RecentSearchEntry) => void) | undefined;
  onClearHistory: () => void;
}

export function SearchSuggestionsGrid({
  gridId,
  query,
  suggestions,
  activeRow,
  activeCol,
  onHoverCell,
  onSelectSuggestion,
  onRemoveSuggestion,
  onSaveRecentSearch,
  onClearHistory,
}: SearchSuggestionsGridProps) {
  const savedEntries = suggestions
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => item.kind === "saved" && Boolean(item.recipe));
  const recentEntries = suggestions
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => !(item.kind === "saved" && Boolean(item.recipe)));

  const hasAnySaveAction = suggestions.some(
    (item) =>
      !(item.kind === "saved" && Boolean(item.recipe)) &&
      Boolean(item.recentEntry) &&
      Boolean(onSaveRecentSearch)
  );
  const gridColCount = hasAnySaveAction ? 3 : 2;

  const renderSuggestionRow = (item: SuggestionItem, idx: number) => {
    const isSaved = item.kind === "saved" && Boolean(item.recipe);
    const hasRowSave =
      !isSaved && Boolean(item.recentEntry) && Boolean(onSaveRecentSearch);
    const removeCol: 1 | 2 = hasRowSave ? 2 : 1;
    const isLabelActive = idx === activeRow && activeCol === 0;
    const isSaveActive = hasRowSave && idx === activeRow && activeCol === 1;
    const isRemoveActive = idx === activeRow && activeCol === removeCol;
    const key = isSaved
      ? `saved-${item.recipe!.id}`
      : `recent-${item.recentEntry ? buildRecentEntryKey(item.recentEntry) : item.text}`;
    const savedSubtext = isSaved
      ? item.recipe?.state.q.trim() ||
        formatStructuredSummary("", item.recipe?.state.structured)
      : "";
    const saveAriaLabel = `Save search ${item.text}`;
    const removeAriaLabel = isSaved
      ? `Delete saved search ${item.text}`
      : `Remove ${item.text} from recent searches`;

    return (
      <div
        key={key}
        role="row"
        className={`flex items-center justify-between gap-2 px-4 py-2 text-sm transition-colors ${
          idx === activeRow
            ? "bg-primary/10 text-foreground"
            : "hover:bg-muted/60 text-foreground/90"
        }`}
      >
        <div
          id={`${gridId}-cell-${idx}-0`}
          role="gridcell"
          aria-selected={isLabelActive}
          aria-colspan={hasAnySaveAction && !hasRowSave ? 2 : undefined}
          className={`flex items-center gap-2 min-w-0 flex-1 cursor-pointer rounded px-1 py-0.5 ${
            isLabelActive ? "ring-2 ring-ring" : ""
          }`}
          onMouseEnter={() => onHoverCell(idx, 0)}
          onMouseDown={(e) => {
            e.preventDefault();
            onSelectSuggestion(item);
          }}
        >
          {isSaved ? (
            <BookmarkCheck
              className="h-3.5 w-3.5 text-primary shrink-0"
              aria-hidden="true"
            />
          ) : (
            <Clock
              className="h-3.5 w-3.5 text-muted-foreground shrink-0"
              aria-hidden="true"
            />
          )}
          <span className="truncate font-medium">
            {renderHighlightedMatch(item.text, query)}
          </span>
          {savedSubtext && (
            <span className="text-xs text-muted-foreground truncate hidden sm:inline">
              ({savedSubtext})
            </span>
          )}
          {!isSaved && item.badges && item.badges.length > 0 && (
            <span className="hidden sm:inline-flex items-center gap-1 shrink-0">
              {item.badges.slice(0, 3).map((badge) => (
                <span
                  key={badge}
                  className="px-1.5 py-0.5 rounded bg-secondary/70 border border-border/50 text-[10px] font-semibold text-muted-foreground"
                >
                  {badge}
                </span>
              ))}
            </span>
          )}
        </div>

        {hasRowSave && (
          <div
            id={`${gridId}-cell-${idx}-1`}
            role="gridcell"
            aria-selected={isSaveActive}
            aria-label={saveAriaLabel}
            className="shrink-0 flex items-center"
            onMouseEnter={() => onHoverCell(idx, 1)}
          >
            <Button
              type="button"
              variant="ghost"
              size="minIcon"
              tabIndex={-1}
              aria-label={saveAriaLabel}
              title="Save search"
              className={`rounded-full text-muted-foreground hover:text-primary hover:bg-primary/10 ${
                isSaveActive
                  ? "ring-2 ring-ring bg-primary/10 text-primary"
                  : ""
              }`}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSaveRecentSearch!(item.recentEntry!);
              }}
            >
              <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        )}

        <div
          id={`${gridId}-cell-${idx}-${removeCol}`}
          role="gridcell"
          aria-selected={isRemoveActive}
          aria-label={removeAriaLabel}
          className="shrink-0 flex items-center"
          onMouseEnter={() => onHoverCell(idx, removeCol)}
        >
          <Button
            type="button"
            variant="ghost"
            size="minIcon"
            tabIndex={-1}
            aria-label={removeAriaLabel}
            className={`rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 ${
              isRemoveActive
                ? "ring-2 ring-ring bg-destructive/10 text-destructive"
                : ""
            }`}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={(e) => {
              e.stopPropagation();
              onRemoveSuggestion(item);
            }}
          >
            {isSaved ? (
              <Trash2 className="h-3 w-3" aria-hidden="true" />
            ) : (
              <X className="h-3 w-3" aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div
      onMouseDown={(e) => e.preventDefault()}
      className="absolute left-0 right-0 mt-2 z-40 rounded-2xl border border-border bg-background shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
    >
      <div
        id={gridId}
        role="grid"
        aria-label="Search suggestions"
        aria-colcount={gridColCount}
        className="max-h-80 overflow-y-auto py-1"
      >
        {savedEntries.length > 0 && (
          <div role="rowgroup" aria-label="Saved Searches">
            <div
              role="row"
              className="flex items-center justify-between px-4 py-1.5 border-b border-border/50 bg-secondary/20"
            >
              <div
                role="columnheader"
                aria-colspan={gridColCount}
                className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground"
              >
                Saved Searches
              </div>
            </div>
            {savedEntries.map(({ item, idx }) =>
              renderSuggestionRow(item, idx)
            )}
          </div>
        )}

        {recentEntries.length > 0 && (
          <div role="rowgroup" aria-label="Recent Searches">
            <div
              role="row"
              className={`flex items-center justify-between px-4 py-1.5 border-b border-border/50 bg-secondary/20 ${
                savedEntries.length > 0 ? "border-t mt-1" : ""
              }`}
            >
              <div
                role="columnheader"
                aria-colspan={gridColCount}
                className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground"
              >
                Recent Searches
              </div>
            </div>
            {recentEntries.map(({ item, idx }) =>
              renderSuggestionRow(item, idx)
            )}
          </div>
        )}
      </div>

      {recentEntries.length > 0 && (
        <div className="flex items-center justify-end px-4 py-1.5 border-t border-border/50 bg-secondary/20">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClearHistory}
            className="target-min-hit inline-flex items-center min-h-6 px-1.5 rounded text-[11px] font-semibold text-muted-foreground hover:text-destructive transition-colors"
          >
            Clear history
          </button>
        </div>
      )}
    </div>
  );
}
