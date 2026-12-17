import { useId, useMemo } from "react";

import {
  AlertTriangle,
  Globe,
  RefreshCw,
  RotateCcw,
  SearchX,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TORZNAB_CATEGORIES } from "@/types/search";

interface ZeroResultsStateProps {
  query: string;
  searchMode: "all" | "selected";
  selectedIndexerCount: number;
  selectedCategories: number[];
  failedIndexers: Array<{ indexerId: string; error?: string }>;
  onBroadenQuery: (nextQuery: string) => void;
  onSearchAllIndexers: () => void;
  onRetryFailed: (failedIds: string[]) => void;
  onClearSearch: () => void;
  onClearCategory?: () => void;
}

export function ZeroResultsState({
  query,
  searchMode,
  selectedIndexerCount,
  selectedCategories,
  failedIndexers,
  onBroadenQuery,
  onSearchAllIndexers,
  onRetryFailed,
  onClearSearch,
  onClearCategory,
}: ZeroResultsStateProps) {
  const headingId = useId();
  const broadenGroupId = useId();

  const tokens = useMemo(() => {
    return query
      .trim()
      .split(/\s+/)
      .filter((token) => token.length > 0);
  }, [query]);

  const categoryLabels = useMemo(() => {
    if (selectedCategories.length === 0) return [];
    const byId = new Map(TORZNAB_CATEGORIES.map((c) => [c.id, c.label]));
    return selectedCategories.map((id) => byId.get(id) ?? `Category ${id}`);
  }, [selectedCategories]);

  const scopeLabel =
    searchMode === "selected" && selectedIndexerCount > 0
      ? `${selectedIndexerCount} selected indexer${selectedIndexerCount === 1 ? "" : "s"}`
      : "all indexers";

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
              No torrents found for &ldquo;{query}&rdquo;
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
                className="rounded-full h-10 px-4 font-semibold border-destructive/40 text-destructive hover:bg-destructive/10"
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
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/40 hover:bg-primary/10 hover:border-primary/50 hover:text-primary px-3 py-1.5 text-xs font-semibold text-foreground transition-colors"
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
