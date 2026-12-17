import { useEffect, useId, useRef } from "react";

import { Bookmark, Clock, Info, Search, Trash2, X } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { SectionHeading } from "@/components/ui/section-heading";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import type { UrlSearchState } from "@/hooks/useUrlSearchState";
import { getTorznabCategoryLabel } from "@/types/search";

import { useRecentSearches } from "../hooks/useRecentSearches";

interface SearchSuggestionsProps {
  onSuggestionClick: (suggestion: string) => void;
  savedSearches?: SavedSearchRecipe[];
  onApplySavedSearch?: (state: UrlSearchState) => void;
  onDeleteSavedSearch?: (id: string) => void;
  className?: string;
}

function summarizeRecipe(state: UrlSearchState): string[] {
  const parts: string[] = [];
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
  savedSearches = [],
  onApplySavedSearch,
  onDeleteSavedSearch,
  className = "",
}: SearchSuggestionsProps) {
  const { recentSearches, removeFromRecentSearches } = useRecentSearches();
  const savedHeadingId = useId();
  const tipHeadingId = useId();
  const recentHeadingId = useId();
  const trendingHeadingId = useId();

  const recentChipRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const firstTrendingChipRef = useRef<HTMLButtonElement | null>(null);
  const pendingFocusIndexRef = useRef<number | null>(null);

  useEffect(() => {
    if (pendingFocusIndexRef.current === null) return;
    const targetIndex = pendingFocusIndexRef.current;
    pendingFocusIndexRef.current = null;

    if (recentSearches.length > 0) {
      const clampedIndex = Math.min(targetIndex, recentSearches.length - 1);
      recentChipRefs.current[clampedIndex]?.focus();
    } else {
      firstTrendingChipRef.current?.focus();
    }
  }, [recentSearches]);

  // Popular search suggestions
  const popularSuggestions = [
    "Batman",
    "Marvel",
    "Game of Thrones",
    "The Office",
    "Breaking Bad",
    "Ubuntu",
    "Windows 11",
    "Adobe",
    "4K movies",
    "REMUX",
  ];

  const handleSuggestionClick = (suggestion: string) => {
    onSuggestionClick(suggestion);
  };

  const handleRemoveRecent = (search: string, index: number) => {
    pendingFocusIndexRef.current = index;
    removeFromRecentSearches(search);
  };

  return (
    <Card
      className={`border-border bg-background shadow rounded-lg overflow-hidden ${className}`}
    >
      <CardContent className="p-6">
        <div className="space-y-8">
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
                {savedSearches.map((recipe) => {
                  const summary = summarizeRecipe(recipe.state);
                  return (
                    <div
                      key={recipe.id}
                      className="group relative flex items-start justify-between gap-2 rounded-xl border border-border/70 bg-secondary/20 hover:bg-primary/5 hover:border-primary/40 transition-all p-3"
                    >
                      <button
                        type="button"
                        onClick={() => onApplySavedSearch(recipe.state)}
                        className="text-left flex-1 min-w-0 space-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                      >
                        <p className="text-sm font-semibold text-foreground truncate">
                          {recipe.name}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          Query:{" "}
                          <span className="font-medium text-foreground/80">
                            {recipe.state.q}
                          </span>
                        </p>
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
                          onClick={() => onDeleteSavedSearch(recipe.id)}
                          className="h-7 w-7 rounded-full inline-flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0 transition-colors"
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
          {recentSearches.length === 0 && (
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
          {recentSearches.length > 0 && (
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
              <div className="flex flex-wrap gap-2.5">
                {recentSearches.map((search, index) => (
                  <Chip
                    key={`${search}-${index}`}
                    buttonRef={(el) => {
                      recentChipRefs.current[index] = el;
                    }}
                    variant="suggestion"
                    onClick={() => handleSuggestionClick(search)}
                    buttonClassName="pl-4 pr-1.5 py-2"
                    trailingAction={{
                      label: `Remove ${search} from recent searches`,
                      icon: <X className="h-3 w-3" aria-hidden="true" />,
                      onClick: () => handleRemoveRecent(search, index),
                      className:
                        "hover:bg-destructive/20 hover:text-destructive opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 lg:focus-visible:opacity-100 focus-visible:opacity-100",
                    }}
                  >
                    <span className="text-sm font-medium text-foreground max-w-[150px] truncate">
                      {search}
                    </span>
                  </Chip>
                ))}
              </div>
            </section>
          )}

          {/* Popular Suggestions section */}
          <section aria-labelledby={trendingHeadingId}>
            <SectionHeading
              id={trendingHeadingId}
              as="h2"
              showDivider
              className="mb-4 group/header"
              iconContainerClassName="p-2 bg-muted rounded-lg group-hover/header:bg-muted transition-colors duration-300"
              icon={<Search className="h-4 w-4 text-foreground" />}
            >
              Trending Topics
            </SectionHeading>
            <div className="flex flex-wrap gap-2.5">
              {popularSuggestions.map((suggestion, index) => (
                <Chip
                  key={suggestion}
                  buttonRef={index === 0 ? firstTrendingChipRef : undefined}
                  variant="trending"
                  onClick={() => handleSuggestionClick(suggestion)}
                  buttonClassName="text-sm font-medium text-foreground"
                >
                  {suggestion}
                </Chip>
              ))}
            </div>
          </section>
        </div>
      </CardContent>
    </Card>
  );
}
