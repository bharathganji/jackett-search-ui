import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";

import { ArrowRight, Loader2, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import { useRecentSearches } from "@/hooks/useRecentSearches";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import {
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  MAX_TORZNAB_CATEGORIES,
  type StructuredSearchParams,
  hasStructuredMediaId,
} from "@/types/search";

import {
  ActiveCategoryChips,
  CategoryFilterPopover,
} from "./search/CategoryFilterPopover";
import {
  SearchSuggestionsGrid,
  type SuggestionItem,
} from "./search/SearchSuggestionsGrid";
import { StructuredSearchControls } from "./search/StructuredSearchControls";

export interface SearchFormHandle {
  focus: () => void;
  setQuery: (value: string) => void;
}

interface SearchFormProps {
  onSubmit: (query: string) => void;
  onCancel: () => void;
  loading: boolean;
  initialValue?: string;
  selectedCategories?: number[];
  onCategoriesChange?: (categories: number[]) => void;
  structuredParams?: StructuredSearchParams | undefined;
  onStructuredParamsChange?:
    ((next: StructuredSearchParams) => void) | undefined;
  savedSearches?: SavedSearchRecipe[] | undefined;
  onApplySavedSearch?: ((recipe: SavedSearchRecipe) => void) | undefined;
  onDeleteSavedSearch?: ((id: string) => void) | undefined;
}

const MAX_SUGGESTIONS = 10;

export const SearchForm = memo(
  forwardRef<SearchFormHandle, SearchFormProps>(
    (
      {
        onSubmit,
        onCancel,
        loading,
        initialValue = "",
        selectedCategories = [],
        onCategoriesChange,
        structuredParams = DEFAULT_STRUCTURED_SEARCH_PARAMS,
        onStructuredParamsChange,
        savedSearches = [],
        onApplySavedSearch,
        onDeleteSavedSearch,
      },
      ref
    ) => {
      const [query, setQuery] = useState(initialValue);
      const [dropdownOpen, setDropdownOpen] = useState(false);
      const [activeRow, setActiveRow] = useState(-1);
      const [activeCol, setActiveCol] = useState<0 | 1>(0);
      const [catPopoverOpen, setCatPopoverOpen] = useState(false);

      const inputRef = useRef<HTMLInputElement | null>(null);
      const comboboxWrapperRef = useRef<HTMLDivElement | null>(null);
      const catTriggerRef = useRef<HTMLButtonElement | null>(null);

      const gridId = useId();
      const catPopoverId = useId();

      const { recentSearches, removeFromRecentSearches, clearRecentSearches } =
        useRecentSearches();
      const { restoreFocus } = useFocusRestoration();

      useImperativeHandle(
        ref,
        () => ({
          focus: () => {
            inputRef.current?.focus();
          },
          setQuery: (value: string) => {
            setQuery(value);
          },
        }),
        []
      );

      const suggestions = useMemo<SuggestionItem[]>(() => {
        const needle = query.trim().toLowerCase();
        const items: SuggestionItem[] = [];
        const seenRecent = new Set<string>();

        if (onApplySavedSearch && savedSearches.length > 0) {
          for (const recipe of savedSearches) {
            const nameMatch = recipe.name.toLowerCase().includes(needle);
            const qMatch = recipe.state.q.toLowerCase().includes(needle);
            if (!needle || nameMatch || qMatch) {
              items.push({
                kind: "saved",
                text: recipe.name,
                recipe,
              });
            }
            if (items.length >= 5) break;
          }
        }

        for (const recent of recentSearches) {
          if (!needle || recent.toLowerCase().includes(needle)) {
            const key = recent.toLowerCase();
            if (!seenRecent.has(key)) {
              seenRecent.add(key);
              items.push({ kind: "recent", text: recent });
            }
          }
          if (items.length >= MAX_SUGGESTIONS) return items;
        }

        return items;
      }, [onApplySavedSearch, query, recentSearches, savedSearches]);

      useEffect(() => {
        if (activeRow >= suggestions.length) {
          setActiveRow(suggestions.length > 0 ? suggestions.length - 1 : -1);
          if (suggestions.length === 0) {
            setActiveCol(0);
          }
        }
      }, [activeRow, suggestions.length]);

      // Close autocomplete dropdown on outside click
      useEffect(() => {
        if (!dropdownOpen) return;
        const handleMouseDown = (e: MouseEvent) => {
          const target = e.target as Node;
          if (
            comboboxWrapperRef.current &&
            !comboboxWrapperRef.current.contains(target)
          ) {
            setDropdownOpen(false);
            setActiveRow(-1);
            setActiveCol(0);
          }
        };
        document.addEventListener("mousedown", handleMouseDown);
        return () => document.removeEventListener("mousedown", handleMouseDown);
      }, [dropdownOpen]);

      const handleClear = () => {
        setQuery("");
        setActiveRow(-1);
        setActiveCol(0);
        inputRef.current?.focus();
      };

      const canSubmitStructured = hasStructuredMediaId(structuredParams);

      const submitQuery = useCallback(
        (value: string) => {
          const trimmed = value.trim();
          setDropdownOpen(false);
          setActiveRow(-1);
          setActiveCol(0);
          setCatPopoverOpen(false);
          if (!trimmed && !canSubmitStructured) return;
          onSubmit(trimmed);
        },
        [canSubmitStructured, onSubmit]
      );

      const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        submitQuery(query);
      };

      const handleSelectSuggestion = useCallback(
        (item: SuggestionItem) => {
          setDropdownOpen(false);
          setActiveRow(-1);
          setActiveCol(0);
          if (item.kind === "saved" && item.recipe && onApplySavedSearch) {
            onApplySavedSearch(item.recipe);
            return;
          }
          setQuery(item.text);
          submitQuery(item.text);
        },
        [onApplySavedSearch, submitQuery]
      );

      const handleRemoveSuggestion = useCallback(
        (item: SuggestionItem) => {
          if (item.kind === "saved" && item.recipe && onDeleteSavedSearch) {
            onDeleteSavedSearch(item.recipe.id);
          } else {
            removeFromRecentSearches(item.text);
          }
          restoreFocus(() => inputRef.current);
        },
        [onDeleteSavedSearch, removeFromRecentSearches, restoreFocus]
      );

      const handleClearHistory = useCallback(() => {
        clearRecentSearches();
        setActiveRow(-1);
        setActiveCol(0);
        setDropdownOpen(false);
        restoreFocus(() => inputRef.current);
      }, [clearRecentSearches, restoreFocus]);

      const gridVisible = dropdownOpen && suggestions.length > 0;

      const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          if (!dropdownOpen) {
            setDropdownOpen(true);
            setActiveRow(suggestions.length > 0 ? 0 : -1);
            setActiveCol(0);
          } else if (suggestions.length > 0) {
            setActiveRow((prev) =>
              prev < suggestions.length - 1 ? prev + 1 : 0
            );
          }
          return;
        }

        if (e.key === "ArrowUp") {
          e.preventDefault();
          if (!dropdownOpen) {
            setDropdownOpen(true);
            setActiveRow(suggestions.length > 0 ? suggestions.length - 1 : -1);
            setActiveCol(0);
          } else if (suggestions.length > 0) {
            setActiveRow((prev) =>
              prev > 0 ? prev - 1 : suggestions.length - 1
            );
          }
          return;
        }

        if (e.key === "ArrowRight" && gridVisible && activeRow >= 0) {
          if (activeCol === 0) {
            e.preventDefault();
            setActiveCol(1);
          }
          return;
        }

        if (e.key === "ArrowLeft" && gridVisible && activeRow >= 0) {
          if (activeCol === 1) {
            e.preventDefault();
            setActiveCol(0);
          }
          return;
        }

        if (e.key === "Escape") {
          if (dropdownOpen) {
            e.preventDefault();
            e.stopPropagation();
            setDropdownOpen(false);
            setActiveRow(-1);
            setActiveCol(0);
          }
          return;
        }

        if (
          (e.key === "Enter" || (e.key === " " && activeCol === 1)) &&
          gridVisible &&
          activeRow >= 0
        ) {
          const selected = suggestions[activeRow];
          if (selected) {
            e.preventDefault();
            if (activeCol === 1) {
              handleRemoveSuggestion(selected);
            } else {
              handleSelectSuggestion(selected);
            }
          }
        }
      };

      const toggleCategory = useCallback(
        (catId: number) => {
          if (!onCategoriesChange) return;
          if (selectedCategories.includes(catId)) {
            onCategoriesChange(selectedCategories.filter((id) => id !== catId));
          } else if (selectedCategories.length < MAX_TORZNAB_CATEGORIES) {
            onCategoriesChange([...selectedCategories, catId]);
          }
        },
        [onCategoriesChange, selectedCategories]
      );

      const handleRemoveCategoryChip = useCallback(
        (
          catId: number,
          index: number,
          chipRefs: Array<HTMLButtonElement | null>
        ) => {
          toggleCategory(catId);
          restoreFocus(() => {
            const remaining = chipRefs.filter((el): el is HTMLButtonElement =>
              Boolean(el && el.isConnected)
            );
            if (remaining.length > 0) {
              return remaining[Math.min(index, remaining.length - 1)] ?? null;
            }
            return catTriggerRef.current;
          });
        },
        [restoreFocus, toggleCategory]
      );

      const handleClearCategoriesFromPopover = useCallback(
        (filterInputRef: React.RefObject<HTMLInputElement | null>) => {
          if (!onCategoriesChange) return;
          onCategoriesChange([]);
          restoreFocus(() => filterInputRef.current ?? catTriggerRef.current);
        },
        [onCategoriesChange, restoreFocus]
      );

      const handleClearCategoriesFromChips = useCallback(() => {
        if (!onCategoriesChange) return;
        onCategoriesChange([]);
        restoreFocus(() => catTriggerRef.current);
      }, [onCategoriesChange, restoreFocus]);

      return (
        <div
          role="search"
          aria-label="Torrent search"
          className="w-full space-y-2.5"
        >
          <form onSubmit={handleSubmit} className="w-full">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              {/* Combobox Search Input */}
              <div ref={comboboxWrapperRef} className="relative flex-1">
                <SearchInput
                  ref={inputRef}
                  label="Search torrents"
                  role="combobox"
                  aria-expanded={gridVisible}
                  aria-haspopup="grid"
                  aria-controls={gridVisible ? gridId : undefined}
                  aria-autocomplete="list"
                  aria-activedescendant={
                    gridVisible && activeRow >= 0
                      ? `${gridId}-cell-${activeRow}-${activeCol}`
                      : undefined
                  }
                  autoComplete="off"
                  className="w-full"
                  inputClassName={`relative w-full h-14 pl-6 ${
                    loading && query.trim() ? "pr-24" : "pr-14"
                  } bg-background/80 shadow-sm border border-input rounded-full transition-all duration-300 focus:ring-4 focus:ring-ring/20 focus:border-ring text-lg backdrop-blur-sm`}
                  placeholder="Search for movies, TV shows, or anything..."
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setDropdownOpen(true);
                    setActiveRow(-1);
                    setActiveCol(0);
                  }}
                  onFocus={() => setDropdownOpen(true)}
                  onKeyDown={handleInputKeyDown}
                  onClear={handleClear}
                  clearLabel="Clear search"
                  clearButtonClassName={
                    loading && query.trim()
                      ? "right-12 h-8 w-8"
                      : "right-4 h-8 w-8"
                  }
                />

                {loading && query.trim() && (
                  <Button
                    type="submit"
                    variant="default"
                    size="icon"
                    aria-label="Search now"
                    title="Abort current stream and search now"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-primary text-primary-foreground shadow-sm hover:bg-primary/90"
                  >
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                )}

                {gridVisible && (
                  <SearchSuggestionsGrid
                    gridId={gridId}
                    query={query}
                    suggestions={suggestions}
                    activeRow={activeRow}
                    activeCol={activeCol}
                    onHoverCell={(row, col) => {
                      setActiveRow(row);
                      setActiveCol(col);
                    }}
                    onSelectSuggestion={handleSelectSuggestion}
                    onRemoveSuggestion={handleRemoveSuggestion}
                    onClearHistory={handleClearHistory}
                  />
                )}
              </div>

              {onCategoriesChange && (
                <CategoryFilterPopover
                  open={catPopoverOpen}
                  onOpenChange={setCatPopoverOpen}
                  popoverId={catPopoverId}
                  triggerRef={catTriggerRef}
                  selectedCategories={selectedCategories}
                  onToggleCategory={toggleCategory}
                  onClearFromPopover={handleClearCategoriesFromPopover}
                />
              )}

              {loading ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={(e) => {
                    e.preventDefault();
                    onCancel();
                  }}
                  className="w-full sm:w-auto h-14 px-8 border-destructive/30 text-destructive bg-destructive/5 hover:bg-destructive/10 transition-all duration-300 rounded-full shadow-sm"
                >
                  <Loader2
                    className="w-5 h-5 mr-3 animate-spin"
                    aria-hidden="true"
                  />
                  Cancel
                </Button>
              ) : (
                <Button
                  variant="default"
                  type="submit"
                  className="w-full sm:w-auto h-14 px-8 transition-all duration-300 hover:scale-105 active:scale-95 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-full shadow-md"
                >
                  <Search className="w-5 h-5 mr-3" aria-hidden="true" />
                  Search
                </Button>
              )}
            </div>
          </form>

          {onStructuredParamsChange && (
            <StructuredSearchControls
              value={structuredParams}
              onChange={onStructuredParamsChange}
            />
          )}

          {onCategoriesChange && (
            <ActiveCategoryChips
              selectedCategories={selectedCategories}
              onRemoveChip={handleRemoveCategoryChip}
              onClearAll={handleClearCategoriesFromChips}
            />
          )}
        </div>
      );
    }
  )
);

SearchForm.displayName = "SearchForm";
