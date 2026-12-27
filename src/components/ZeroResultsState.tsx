import { useId, useMemo } from "react";

import {
  AlertTriangle,
  Globe,
  RefreshCw,
  RotateCcw,
  SearchX,
  SlidersHorizontal,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  hasStructuredMediaId,
  normalizeStructuredSearchParams,
} from "@/lib/structuredSearch";
import {
  formatStructuredSummary,
  getStructuredParamChips,
  hasActiveStructuredParams,
} from "@/lib/structuredSearchDisplay";
import { getTorznabCategoryLabel } from "@/lib/torznabCategories";
import type { StructuredSearchParams } from "@/types/search";

interface ZeroResultsStateProps {
  query: string;
  browseLabel?: string | undefined;
  searchMode: "all" | "selected";
  selectedIndexerCount: number;
  selectedCategories: number[];
  failedIndexers: Array<{ indexerId: string; error?: string }>;
  structuredParams?: StructuredSearchParams | undefined;
  onBroadenQuery: (nextQuery: string) => void;
  onSearchAllIndexers: () => void;
  onRetryFailed: (failedIds: string[]) => void;
  onClearSearch: () => void;
  onClearCategory?: () => void;
  onRelaxStructured?: ((next: StructuredSearchParams) => void) | undefined;
}

export function ZeroResultsState({
  query,
  browseLabel,
  searchMode,
  selectedIndexerCount,
  selectedCategories,
  failedIndexers,
  structuredParams,
  onBroadenQuery,
  onSearchAllIndexers,
  onRetryFailed,
  onClearSearch,
  onClearCategory,
  onRelaxStructured,
}: ZeroResultsStateProps) {
  const headingId = useId();
  const broadenGroupId = useId();
  const structuredGroupId = useId();

  const trimmedQuery = query.trim();
  const normalizedStructured = useMemo(
    () => normalizeStructuredSearchParams(structuredParams),
    [structuredParams]
  );
  const hasStructured = hasActiveStructuredParams(normalizedStructured);
  const structuredChips = useMemo(
    () => getStructuredParamChips(normalizedStructured),
    [normalizedStructured]
  );

  const tokens = useMemo(() => {
    return trimmedQuery.split(/\s+/).filter((token) => token.length > 0);
  }, [trimmedQuery]);

  const categoryLabels = useMemo(() => {
    if (selectedCategories.length === 0) return [];
    return selectedCategories.map((id) => getTorznabCategoryLabel(id));
  }, [selectedCategories]);

  const scopeLabel =
    searchMode === "selected" && selectedIndexerCount > 0
      ? `${selectedIndexerCount} selected indexer${selectedIndexerCount === 1 ? "" : "s"}`
      : "all indexers";

  const headingText = useMemo(() => {
    if (trimmedQuery) {
      return `No torrents found for \u201C${trimmedQuery}\u201D`;
    }
    if (hasStructured) {
      return `No torrents found for ${formatStructuredSummary("", normalizedStructured)}`;
    }
    if (browseLabel) {
      return `No torrents found for ${browseLabel}`;
    }
    return "No torrents found";
  }, [browseLabel, hasStructured, normalizedStructured, trimmedQuery]);

  const relaxationActions = useMemo(() => {
    if (!onRelaxStructured || !hasStructured) return [];
    const actions: Array<{
      id: string;
      label: string;
      next: StructuredSearchParams;
    }> = [];

    const canRun = (next: StructuredSearchParams) =>
      Boolean(trimmedQuery || hasStructuredMediaId(next));

    if (normalizedStructured.ep) {
      const next = normalizeStructuredSearchParams({
        ...normalizedStructured,
        ep: "",
      });
      if (canRun(next)) {
        actions.push({ id: "drop-ep", label: "Drop episode", next });
      }
    }

    if (normalizedStructured.season) {
      const next = normalizeStructuredSearchParams({
        ...normalizedStructured,
        season: "",
        ep: "",
      });
      if (canRun(next)) {
        actions.push({ id: "drop-season", label: "Drop season", next });
      }
    }

    if (normalizedStructured.year) {
      const next = normalizeStructuredSearchParams({
        ...normalizedStructured,
        year: "",
      });
      if (canRun(next)) {
        actions.push({ id: "drop-year", label: "Drop year", next });
      }
    }

    if (
      trimmedQuery &&
      (normalizedStructured.searchType !== "search" ||
        hasStructuredMediaId(normalizedStructured))
    ) {
      actions.push({
        id: "title-all-mode",
        label: "Search by title in All mode",
        next: DEFAULT_STRUCTURED_SEARCH_PARAMS,
      });
    }

    return actions;
  }, [hasStructured, normalizedStructured, onRelaxStructured, trimmedQuery]);

  const handleRemoveToken = (indexToRemove: number) => {
    const remaining = tokens.filter((_, idx) => idx !== indexToRemove);
    if (remaining.length > 0) {
      onBroadenQuery(remaining.join(" "));
    }
  };

  return (
    <section aria-labelledby={headingId} className="w-full">
      <Card className="border-border bg-background shadow-sm rounded-xl overflow-hidden">
        <CardContent className="p-6 sm:p-10 flex flex-col items-center text-center gap-6">
          <div className="p-3.5 rounded-2xl bg-muted/60 border border-border/60 text-muted-foreground">
            <SearchX className="h-7 w-7" aria-hidden="true" />
          </div>

          <div className="space-y-2 max-w-xl">
            <h2
              id={headingId}
              className="text-lg sm:text-xl font-bold tracking-tight text-foreground"
            >
              {headingText}
            </h2>
            <p className="text-sm text-muted-foreground">
              Searched across{" "}
              <span className="font-semibold text-foreground">
                {scopeLabel}
              </span>
              {categoryLabels.length > 0 && (
                <>
                  {" "}
                  in{" "}
                  <span className="font-semibold text-foreground">
                    {categoryLabels.join(", ")}
                  </span>
                </>
              )}
              .
              {failedIndexers.length > 0 && (
                <>
                  {" "}
                  <span className="font-semibold text-destructive">
                    {failedIndexers.length} indexer
                    {failedIndexers.length === 1 ? "" : "s"} failed to respond.
                  </span>
                </>
              )}
            </p>
          </div>

          {structuredChips.length > 0 && (
            <div className="w-full max-w-xl space-y-2">
              <p
                id={structuredGroupId}
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground inline-flex items-center gap-1.5"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Active structured parameters
              </p>
              <div
                role="group"
                aria-labelledby={structuredGroupId}
                className="flex flex-wrap justify-center gap-1.5"
              >
                {structuredChips.map((chip) => (
                  <span
                    key={chip.key}
                    className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-medium text-foreground"
                  >
                    <span className="text-muted-foreground">{chip.label}:</span>
                    <span className="font-semibold">{chip.value}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {failedIndexers.length > 0 && (
            <div className="w-full max-w-lg rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-2.5 text-left text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-destructive mb-1">
                <AlertTriangle
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>Failed indexers ({failedIndexers.length})</span>
              </div>
              <ul className="space-y-0.5 text-muted-foreground">
                {failedIndexers.slice(0, 5).map(({ indexerId, error }) => (
                  <li key={indexerId} className="truncate">
                    <span className="font-semibold text-foreground/90">
                      {indexerId}:
                    </span>{" "}
                    {error || "Failed to respond"}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Primary & secondary recovery actions */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {relaxationActions.map((action) => (
              <Button
                key={action.id}
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full h-10 px-4 font-semibold border-control-border-primary hover:bg-primary/10"
                onClick={() => onRelaxStructured?.(action.next)}
              >
                {action.label}
              </Button>
            ))}

            {searchMode === "selected" && (
              <Button
                type="button"
                variant="default"
                size="sm"
                className="rounded-full h-10 px-5 font-semibold"
                onClick={onSearchAllIndexers}
              >
                <Globe className="h-4 w-4 mr-2" aria-hidden="true" />
                Search all indexers
              </Button>
            )}

            {selectedCategories.length > 0 && onClearCategory && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full h-10 px-4 font-semibold"
                onClick={onClearCategory}
              >
                Search all categories
              </Button>
            )}

            {failedIndexers.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full h-10 px-4 font-semibold border-control-border-destructive text-destructive hover:bg-destructive/10"
                onClick={() =>
                  onRetryFailed(failedIndexers.map((f) => f.indexerId))
                }
              >
                <RefreshCw className="h-4 w-4 mr-2" aria-hidden="true" />
                Retry failed indexers ({failedIndexers.length})
              </Button>
            )}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="rounded-full h-10 px-4 font-semibold text-muted-foreground hover:text-foreground"
              onClick={onClearSearch}
            >
              <RotateCcw className="h-4 w-4 mr-2" aria-hidden="true" />
              Clear search
            </Button>
          </div>

          {/* Broaden query chips for multi-word queries */}
          {tokens.length > 1 && (
            <div className="w-full max-w-xl pt-4 border-t border-border/50 space-y-2.5">
              <p
                id={broadenGroupId}
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Broaden your search by removing a term:
              </p>
              <div
                role="group"
                aria-labelledby={broadenGroupId}
                className="flex flex-wrap justify-center gap-2"
              >
                {tokens.map((token, idx) => (
                  <button
                    key={`${token}-${idx}`}
                    type="button"
                    onClick={() => handleRemoveToken(idx)}
                    aria-label={`Remove "${token}" from search query`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-control-border bg-secondary/40 hover:bg-primary/10 hover:border-control-border-primary hover:text-primary px-3 py-1.5 text-xs font-semibold text-foreground transition-colors"
                  >
                    <span>{token}</span>
                    <X
                      className="h-3.5 w-3.5 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
