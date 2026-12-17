import { useEffect, useId, useRef } from "react";

import { Clock, Info, Search, X } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { SectionHeading } from "@/components/ui/section-heading";

import { useRecentSearches } from "../hooks/useRecentSearches";

interface SearchSuggestionsProps {
  onSuggestionClick: (suggestion: string) => void;
  className?: string;
}

export function SearchSuggestions({
  onSuggestionClick,
  className = "",
}: SearchSuggestionsProps) {
  const { recentSearches, removeFromRecentSearches } = useRecentSearches();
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
                  <span className="font-medium text-foreground">720p</span> or a{" "}
                  <span className="font-medium text-foreground">year</span> to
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
