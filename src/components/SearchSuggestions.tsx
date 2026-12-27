import { useId, useRef } from "react";

import {
  Bookmark,
  BookmarkPlus,
  Clock,
  Compass,
  Info,
  Trash2,
  X,
} from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import type { UrlSearchState } from "@/hooks/useUrlSearchState";
import { formatWatchlistAge } from "@/lib/formatWatchlistAge";
import {
  buildRecentEntryKey,
  formatRecentEntryLabel,
  formatStructuredSummary,
  getRecentEntryScopeBadges,
  getStructuredParamChips,
} from "@/lib/structuredSearchDisplay";
import {
  BROWSE_CATEGORY_SHELF,
  formatBrowseLabel,
  getTorznabCategoryLabel,
} from "@/lib/torznabCategories";

import {
  type RecentSearchEntry,
  useRecentSearches,
} from "../hooks/useRecentSearches";

interface SearchSuggestionsProps {
  onSuggestionClick: (suggestion: string) => void;
  onBrowseLatest?: ((categoryId?: number) => void) | undefined;
  onReplayRecentSearch?: ((entry: RecentSearchEntry) => void) | undefined;
  onSaveRecentSearch?: ((entry: RecentSearchEntry) => void) | undefined;
  savedSearches?: SavedSearchRecipe[];
  onApplySavedSearch?: (
    state: UrlSearchState,
    recipe?: SavedSearchRecipe
  ) => void;
  onDeleteSavedSearch?: (id: string) => void;
  className?: string;
}

function summarizeRecipe(state: UrlSearchState): string[] {
  const parts: string[] = [];
  if (state.mode === "browse") {
    parts.push("Browse Latest");
  }
  for (const chip of getStructuredParamChips(state.structured)) {
    parts.push(
      chip.key === "mode" ? chip.value : `${chip.label}:${chip.value}`
    );
  }
  if (state.categories.length > 0) {
    const firstLabel = getTorznabCategoryLabel(state.categories[0]!);
    parts.push(
      state.categories.length === 1
        ? firstLabel
        : `${firstLabel} +${state.categories.length - 1}`
    );
  }
  if (state.indexers.length > 0) {
    parts.push(
      `${state.indexers.length} indexer${state.indexers.length === 1 ? "" : "s"}`
    );
  }
  if (state.facets.qualities.length > 0) {
    parts.push(state.facets.qualities.join("/"));
  }
  if (state.facets.codecs.length > 0) {
    parts.push(state.facets.codecs.join("/"));
  }
  if (state.facets.sources && state.facets.sources.length > 0) {
    parts.push(state.facets.sources.join("/"));
  }
  if (state.facets.hdr && state.facets.hdr.length > 0) {
    parts.push(state.facets.hdr.join("/"));
  }
  if (state.facets.freeleechOnly) {
    parts.push("Freeleech");
  }
  if (state.facets.minSeeders !== null) {
    parts.push(`${state.facets.minSeeders}+ seeds`);
  }
  if (state.facets.hideDead) {
    parts.push("Hide dead");
  }
  if (state.f.trim()) {
    parts.push(`Filter: ${state.f.trim()}`);
  }
  if (state.sort !== "Seeders" || state.dir !== "desc") {
    parts.push(`Sort: ${state.sort}`);
  }
  return parts;
}

export function SearchSuggestions({
  onSuggestionClick,
  onBrowseLatest,
  onReplayRecentSearch,
  onSaveRecentSearch,
  savedSearches = [],
  onApplySavedSearch,
  onDeleteSavedSearch,
  className = "",
}: SearchSuggestionsProps) {
  const { recentEntries, removeFromRecentSearches } = useRecentSearches();
  const browseHeadingId = useId();
  const savedHeadingId = useId();
  const tipHeadingId = useId();
  const recentHeadingId = useId();

  const recentChipRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const savedSearchRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const { restoreFocus } = useFocusRestoration();

  const getSearchInputFallback = (): HTMLElement | null =>
    document.querySelector<HTMLInputElement>('input[role="combobox"]');

  const handleRecentClick = (entry: RecentSearchEntry) => {
    if (onReplayRecentSearch) {
      onReplayRecentSearch(entry);
      return;
    }
    onSuggestionClick(entry.query);
  };

  const handleRemoveRecent = (entry: RecentSearchEntry, index: number) => {
    removeFromRecentSearches(entry);
    restoreFocus(() => {
      const remaining = recentChipRefs.current.filter(
        (el): el is HTMLButtonElement => Boolean(el && el.isConnected)
      );
      if (remaining.length > 0) {
        return remaining[Math.min(index, remaining.length - 1)] ?? null;
      }
      const firstSaved = savedSearchRefs.current.find(
        (el): el is HTMLButtonElement => Boolean(el && el.isConnected)
      );
      return firstSaved ?? getSearchInputFallback();
    });
  };

  const handleDeleteSaved = (id: string, index: number) => {
    if (!onDeleteSavedSearch) return;
    onDeleteSavedSearch(id);
    restoreFocus(() => {
      const remaining = savedSearchRefs.current.filter(
        (el): el is HTMLButtonElement => Boolean(el && el.isConnected)
      );
      if (remaining.length > 0) {
        return remaining[Math.min(index, remaining.length - 1)] ?? null;
      }
      const firstRecent = recentChipRefs.current.find(
        (el): el is HTMLButtonElement => Boolean(el && el.isConnected)
      );
      return firstRecent ?? getSearchInputFallback();
    });
  };

  // Keep refs trimmed to current list lengths
  recentChipRefs.current.length = recentEntries.length;
  savedSearchRefs.current.length = savedSearches.length;

  return (
    <Card
      className={`border-border bg-background shadow rounded-lg overflow-hidden ${className}`}
    >
      <CardContent className="p-6">
        <div className="space-y-8">
          {/* Browse Latest Releases shelf */}
          {onBrowseLatest && (
            <section aria-labelledby={browseHeadingId}>
              <SectionHeading
                id={browseHeadingId}
                as="h2"
                showDivider
                className="mb-4 group/header"
                iconContainerClassName="p-2 bg-primary/10 rounded-lg"
                icon={<Compass className="h-4 w-4 text-primary" />}
              >
                Browse Latest Releases
              </SectionHeading>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {BROWSE_CATEGORY_SHELF.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => onBrowseLatest(item.categoryId ?? undefined)}
                    className="flex flex-col items-start gap-0.5 rounded-xl border border-control-border bg-secondary/20 hover:bg-primary/5 hover:border-control-border-primary transition-all px-3.5 py-2.5 text-left min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span className="text-sm font-semibold text-foreground">
                      {item.label}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {item.description}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Saved Searches section */}
          {savedSearches.length > 0 && onApplySavedSearch && (
            <section aria-labelledby={savedHeadingId}>
              <SectionHeading
                id={savedHeadingId}
                as="h2"
                showDivider
                className="mb-4 group/header"
                iconContainerClassName="p-2 bg-primary/10 rounded-lg"
                icon={<Bookmark className="h-4 w-4 text-primary" />}
              >
                Saved Searches
              </SectionHeading>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {savedSearches.map((recipe, index) => {
                  const summary = summarizeRecipe(recipe.state);
                  const trimmedQ = recipe.state.q.trim();
                  const structuredFallback = formatStructuredSummary(
                    "",
                    recipe.state.structured
                  );
                  return (
                    <div
                      key={recipe.id}
                      className="group relative flex items-start justify-between gap-2 rounded-xl border border-control-border bg-secondary/20 hover:bg-primary/5 hover:border-control-border-primary transition-all p-3"
                    >
                      <button
                        ref={(el) => {
                          savedSearchRefs.current[index] = el;
                        }}
                        type="button"
                        onClick={() => onApplySavedSearch(recipe.state, recipe)}
                        className="text-left flex-1 min-w-0 space-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-sm font-semibold text-foreground truncate">
                            {recipe.name}
                          </p>
                          {(recipe.lastUnseenCount ?? 0) > 0 && (
                            <span className="inline-flex items-center rounded-full bg-badge-success-soft text-badge-success-soft-foreground border border-badge-success-soft-border px-1.5 py-0 text-[10px] font-bold font-mono tabular-nums shrink-0">
                              {recipe.lastUnseenCount} new
                            </span>
                          )}
                          <span className="text-[10px] text-muted-foreground ml-auto shrink-0">
                            {formatWatchlistAge(recipe.lastRunAt)}
                          </span>
                        </div>
                        {trimmedQ ? (
                          <p className="text-xs text-muted-foreground truncate">
                            Query:{" "}
                            <span className="font-medium text-foreground/80">
                              {trimmedQ}
                            </span>
                          </p>
                        ) : structuredFallback ? (
                          <p className="text-xs text-muted-foreground truncate">
                            <span className="font-medium text-foreground/80">
                              {structuredFallback}
                            </span>
                          </p>
                        ) : recipe.state.mode === "browse" ? (
                          <p className="text-xs text-muted-foreground truncate">
                            <span className="font-medium text-foreground/80">
                              {formatBrowseLabel(recipe.state.categories)}
                            </span>
                          </p>
                        ) : null}
                        {summary.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {summary.slice(0, 4).map((tag) => (
                              <span
                                key={tag}
                                className="px-1.5 py-0.5 rounded bg-background/80 border border-border/50 text-[10px] font-semibold text-muted-foreground"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </button>
                      {onDeleteSavedSearch && (
                        <button
                          type="button"
                          aria-label={`Delete saved search ${recipe.name}`}
                          onClick={() => handleDeleteSaved(recipe.id, index)}
                          className="h-7 w-7 min-h-6 min-w-6 rounded-full inline-flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Onboarding Tip - shown when no recent searches */}
          {recentEntries.length === 0 && (
            <section aria-labelledby={tipHeadingId}>
              <SectionHeading
                id={tipHeadingId}
                as="h2"
                showDivider
                className="mb-4 group/header"
                iconContainerClassName="p-2 bg-muted/50 rounded-lg"
                icon={<Info className="h-4 w-4 text-muted-foreground" />}
              >
                Tip
              </SectionHeading>
              <div className="px-4 py-2 bg-muted/30 border border-border/50 rounded-lg">
                <p className="text-sm text-muted-foreground">
                  Press{" "}
                  <kbd className="px-1.5 py-0.5 text-xs font-mono bg-background border border-border rounded">
                    Ctrl+K
                  </kbd>{" "}
                  or{" "}
                  <kbd className="px-1.5 py-0.5 text-xs font-mono bg-background border border-border rounded">
                    Cmd+K
                  </kbd>{" "}
                  to focus search from anywhere
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  Use fuzzy terms like{" "}
                  <span className="font-medium text-foreground">720p</span> or{" "}
                  <span className="font-medium text-foreground">-cam</span> to
                  filter results, or press{" "}
                  <kbd className="px-1.5 py-0.5 text-xs font-mono bg-background border border-border rounded">
                    ?
                  </kbd>{" "}
                  for keyboard shortcuts
                </p>
              </div>
            </section>
          )}

          {/* Recent Searches section */}
          {recentEntries.length > 0 && (
            <section aria-labelledby={recentHeadingId}>
              <SectionHeading
                id={recentHeadingId}
                as="h2"
                showDivider
                className="mb-4 group/header"
                iconContainerClassName="p-2 bg-muted rounded-lg group-hover/header:bg-muted transition-colors duration-300"
                icon={<Clock className="h-4 w-4 text-foreground" />}
              >
                Recent Activity
              </SectionHeading>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {recentEntries.map((entry, index) => {
                  const label = formatRecentEntryLabel(entry);
                  const badges = getRecentEntryScopeBadges(entry);
                  const entryKey = buildRecentEntryKey(entry);
                  return (
                    <div
                      key={entryKey}
                      className="group relative flex items-center justify-between gap-2 rounded-xl border border-control-border bg-secondary/20 hover:bg-primary/5 hover:border-control-border-primary transition-all px-3 py-2"
                    >
                      <button
                        ref={(el) => {
                          recentChipRefs.current[index] = el;
                        }}
                        type="button"
                        onClick={() => handleRecentClick(entry)}
                        className="text-left flex-1 min-w-0 space-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                      >
                        <p className="text-sm font-medium text-foreground truncate">
                          {label}
                        </p>
                        {badges.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {badges.map((badge) => (
                              <span
                                key={badge}
                                className="px-1.5 py-0.5 rounded bg-background/80 border border-border/50 text-[10px] font-semibold text-muted-foreground"
                              >
                                {badge}
                              </span>
                            ))}
                          </div>
                        )}
                      </button>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {onSaveRecentSearch && (
                          <button
                            type="button"
                            aria-label={`Save search ${label}`}
                            title="Save search"
                            onClick={() => onSaveRecentSearch(entry)}
                            className="h-7 w-7 min-h-6 min-w-6 rounded-full inline-flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                          >
                            <BookmarkPlus
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Remove ${label} from recent searches`}
                          onClick={() => handleRemoveRecent(entry, index)}
                          className="h-7 w-7 min-h-6 min-w-6 rounded-full inline-flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 lg:focus-visible:opacity-100 focus-visible:opacity-100 transition-colors"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
