import {
  Suspense,
  forwardRef,
  lazy,
  memo,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";

import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import {
  type RecentSearchEntry,
  useRecentSearches,
} from "@/hooks/useRecentSearches";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import { useSmartQuerySuggestion } from "@/hooks/useSmartQuerySuggestion";
import {
  clampSuggestionsGridPosition,
  resolveSuggestionsKeyDown,
} from "@/lib/menuNavigation";
import { toggleTorznabCategoryId } from "@/lib/searchActionHelpers";
import {
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  hasStructuredMediaId,
} from "@/lib/structuredSearch";
import { buildSearchSuggestions } from "@/lib/structuredSearchDisplay";
import { MAX_TORZNAB_CATEGORIES } from "@/lib/torznabCategories";
import type { Indexer } from "@/types/indexer";
import type { StructuredSearchParams } from "@/types/search";

import {
  ActiveCategoryChips,
  CategoryFilterPopover,
} from "./search/CategoryFilterPopover";
import { SearchSubmitButton } from "./search/SearchSubmitButton";
import type { SuggestionItem } from "./search/SearchSuggestionsGrid";
import { StructuredSearchControls } from "./search/StructuredSearchControls";

const SmartQueryBanner = lazy(() =>
  import("./search/SmartQueryBanner").then((m) => ({
    default: m.SmartQueryBanner,
  }))
);

const loadSearchSuggestionsGrid = () =>
  import("./search/SearchSuggestionsGrid").then((m) => ({
    default: m.SearchSuggestionsGrid,
  }));
const SearchSuggestionsGrid = lazy(loadSearchSuggestionsGrid);

export interface SearchFormHandle {
  focus: (options?: { programmatic?: boolean }) => void;
  setQuery: (value: string) => void;
}

interface SearchFormProps {
  onSubmit: (query: string) => void;
  onBrowseLatest?: (() => void) | undefined;
  onCancel: () => void;
  loading: boolean;
  initialValue?: string;
  indexers?: Indexer[] | undefined;
  selectedCategories?: number[];
  onCategoriesChange?: (categories: number[]) => void;
  structuredParams?: StructuredSearchParams | undefined;
  onStructuredParamsChange?:
    ((next: StructuredSearchParams) => void) | undefined;
  savedSearches?: SavedSearchRecipe[] | undefined;
  onApplySavedSearch?: ((recipe: SavedSearchRecipe) => void) | undefined;
  onDeleteSavedSearch?: ((id: string) => void) | undefined;
  onReplayRecentSearch?: ((entry: RecentSearchEntry) => void) | undefined;
  onSaveRecentSearch?: ((entry: RecentSearchEntry) => void) | undefined;
  onInputFocus?: (() => void) | undefined;
}

export const SearchForm = memo(
  forwardRef<SearchFormHandle, SearchFormProps>(
    (
      {
        onSubmit,
        onBrowseLatest,
        onCancel,
        loading,
        initialValue = "",
        indexers,
        selectedCategories = [],
        onCategoriesChange,
        structuredParams = DEFAULT_STRUCTURED_SEARCH_PARAMS,
        onStructuredParamsChange,
        savedSearches = [],
        onApplySavedSearch,
        onDeleteSavedSearch,
        onReplayRecentSearch,
        onSaveRecentSearch,
        onInputFocus,
      },
      ref
    ) => {
      const [query, setQuery] = useState(initialValue);
      const [dropdownOpen, setDropdownOpen] = useState(false);
      const [activeRow, setActiveRow] = useState(-1);
      const [activeCol, setActiveCol] = useState<0 | 1 | 2>(0);
      const [catPopoverOpen, setCatPopoverOpen] = useState(false);
      const inputRef = useRef<HTMLInputElement | null>(null);
      const comboboxWrapperRef = useRef<HTMLDivElement | null>(null);
      const catTriggerRef = useRef<HTMLButtonElement | null>(null);
      const suppressNextFocusPreloadRef = useRef(false);
      const gridId = useId();
      const catPopoverId = useId();
      const { recentEntries, removeFromRecentSearches, clearRecentSearches } =
        useRecentSearches();
      const { restoreFocus } = useFocusRestoration();
      const smartQuery = useSmartQuerySuggestion({
        query,
        setQuery,
        structuredParams,
        onStructuredParamsChange,
      });

      useImperativeHandle(ref, () => ({
        focus: (options?: { programmatic?: boolean }) => {
          if (options?.programmatic) suppressNextFocusPreloadRef.current = true;
          inputRef.current?.focus();
        },
        setQuery: (value: string) => setQuery(value),
      }));

      const suggestions = useMemo<SuggestionItem[]>(
        () =>
          buildSearchSuggestions(
            query,
            recentEntries,
            savedSearches,
            Boolean(onApplySavedSearch),
            10
          ),
        [onApplySavedSearch, query, recentEntries, savedSearches]
      );

      const preloadSuggestionsGrid = () => {
        if (suggestions.length > 0) void loadSearchSuggestionsGrid();
      };

      const rowHasSaveAction = useCallback(
        (item: SuggestionItem | undefined) =>
          Boolean(
            item &&
            !(item.kind === "saved" && Boolean(item.recipe)) &&
            item.recentEntry &&
            onSaveRecentSearch
          ),
        [onSaveRecentSearch]
      );

      useEffect(() => {
        const clamped = clampSuggestionsGridPosition(
          activeRow,
          activeCol,
          suggestions.length,
          (r) => (rowHasSaveAction(suggestions[r]) ? 2 : 1)
        );
        if (clamped.row !== activeRow) setActiveRow(clamped.row);
        if (clamped.col !== activeCol) setActiveCol(clamped.col);
      }, [activeCol, activeRow, rowHasSaveAction, suggestions]);

      const closeDropdown = useCallback(() => {
        setDropdownOpen(false);
        setActiveRow(-1);
        setActiveCol(0);
      }, []);

      useEffect(() => {
        if (!dropdownOpen) return;
        const handleMouseDown = (e: MouseEvent) => {
          if (!comboboxWrapperRef.current?.contains(e.target as Node))
            closeDropdown();
        };
        document.addEventListener("mousedown", handleMouseDown);
        return () => document.removeEventListener("mousedown", handleMouseDown);
      }, [closeDropdown, dropdownOpen]);

      const handleClear = () => {
        setQuery("");
        setActiveRow(-1);
        setActiveCol(0);
        inputRef.current?.focus();
      };

      const canSubmitStructured = hasStructuredMediaId(structuredParams);
      const isBrowseAction =
        Boolean(onBrowseLatest) && !query.trim() && !canSubmitStructured;
      const showInFlightSubmit =
        loading && Boolean(query.trim() || canSubmitStructured);

      const submitQuery = useCallback(
        (value: string) => {
          const trimmed = value.trim();
          closeDropdown();
          setCatPopoverOpen(false);
          if (!trimmed && !canSubmitStructured) onBrowseLatest?.();
          else onSubmit(trimmed);
        },
        [canSubmitStructured, closeDropdown, onBrowseLatest, onSubmit]
      );

      const handleSelectSuggestion = (item: SuggestionItem) => {
        closeDropdown();
        if (item.kind === "saved" && item.recipe && onApplySavedSearch)
          return onApplySavedSearch(item.recipe);
        if (item.kind === "recent" && item.recentEntry) {
          if (onReplayRecentSearch)
            return onReplayRecentSearch(item.recentEntry);
          if (!item.recentEntry.structured)
            onStructuredParamsChange?.(DEFAULT_STRUCTURED_SEARCH_PARAMS);
        }
        const nextQuery = item.recentEntry?.query ?? item.text;
        setQuery(nextQuery);
        submitQuery(nextQuery);
      };

      const handleRemoveSuggestion = (item: SuggestionItem) => {
        if (item.kind === "saved" && item.recipe && onDeleteSavedSearch)
          onDeleteSavedSearch(item.recipe.id);
        else removeFromRecentSearches(item.recentEntry ?? item.text);
        restoreFocus(() => inputRef.current);
      };

      const gridVisible = dropdownOpen && suggestions.length > 0;

      const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        const outcome = resolveSuggestionsKeyDown({
          key: e.key,
          dropdownOpen,
          gridVisible,
          activeRow,
          activeCol,
          rowCount: suggestions.length,
          getMaxCol: (r) => (rowHasSaveAction(suggestions[r]) ? 2 : 1),
        });
        if (!outcome) return;
        e.preventDefault();
        if (outcome.type === "open" || outcome.type === "move") {
          if (outcome.type === "open") setDropdownOpen(true);
          setActiveRow(outcome.row);
          setActiveCol(outcome.type === "open" ? 0 : outcome.col);
        } else if (outcome.type === "close") {
          e.stopPropagation();
          closeDropdown();
        } else {
          const selected = suggestions[outcome.row];
          if (!selected) return;
          if (outcome.col === 0) handleSelectSuggestion(selected);
          else if (
            rowHasSaveAction(selected) &&
            outcome.col === 1 &&
            selected.recentEntry
          ) {
            onSaveRecentSearch?.(selected.recentEntry);
            restoreFocus(() => inputRef.current);
          } else handleRemoveSuggestion(selected);
        }
      };

      const toggleCategory = (catId: number) => {
        if (!onCategoriesChange) return;
        const next = toggleTorznabCategoryId(
          selectedCategories,
          catId,
          MAX_TORZNAB_CATEGORIES
        );
        if (next) onCategoriesChange(next);
      };

      const handleRemoveCategoryChip = (
        catId: number,
        index: number,
        chipRefs: Array<HTMLButtonElement | null>
      ) => {
        toggleCategory(catId);
        restoreFocus(() => {
          const live = chipRefs.filter((el): el is HTMLButtonElement =>
            Boolean(el?.isConnected)
          );
          return (
            live[Math.min(index, live.length - 1)] ?? catTriggerRef.current
          );
        });
      };

      const handleClearCategories = (target?: HTMLElement | null) => {
        if (!onCategoriesChange) return;
        onCategoriesChange([]);
        restoreFocus(() => target ?? catTriggerRef.current);
      };

      const activateInput = () => {
        preloadSuggestionsGrid();
        onInputFocus?.();
        setDropdownOpen(true);
      };

      const handleInputFocus = () => {
        if (suppressNextFocusPreloadRef.current)
          suppressNextFocusPreloadRef.current = false;
        else activateInput();
      };

      return (
        <div
          role="search"
          aria-label="Torrent search"
          className="w-full space-y-2.5"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitQuery(query);
            }}
            className="w-full"
          >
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
                    showInFlightSubmit ? "pr-24" : "pr-14"
                  } bg-background/80 shadow-sm border border-control-border rounded-full transition-all duration-300 focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring text-lg backdrop-blur-sm`}
                  placeholder="Search for movies, TV shows, or anything..."
                  value={query}
                  onChange={(e) => {
                    const nextValue = e.target.value;
                    setQuery(nextValue);
                    setDropdownOpen(true);
                    setActiveRow(-1);
                    setActiveCol(0);
                    if (nextValue.trim().length > 0) onInputFocus?.();
                    preloadSuggestionsGrid();
                  }}
                  onMouseDown={activateInput}
                  onFocus={handleInputFocus}
                  onMouseEnter={preloadSuggestionsGrid}
                  onKeyDown={handleInputKeyDown}
                  onPaste={smartQuery.handlePaste}
                  onClear={handleClear}
                  clearLabel="Clear search"
                  clearButtonClassName={
                    showInFlightSubmit ? "right-12 h-8 w-8" : "right-4 h-8 w-8"
                  }
                />

                {showInFlightSubmit && (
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
                  <Suspense fallback={null}>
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
                      onSaveRecentSearch={onSaveRecentSearch}
                      onClearHistory={() => {
                        clearRecentSearches();
                        closeDropdown();
                        restoreFocus(() => inputRef.current);
                      }}
                    />
                  </Suspense>
                )}
              </div>

              {onCategoriesChange && (
                <CategoryFilterPopover
                  open={catPopoverOpen}
                  onOpenChange={setCatPopoverOpen}
                  popoverId={catPopoverId}
                  triggerRef={catTriggerRef}
                  selectedCategories={selectedCategories}
                  indexers={indexers}
                  onToggleCategory={toggleCategory}
                  onClearFromPopover={(refEl) =>
                    handleClearCategories(refEl.current)
                  }
                />
              )}

              <SearchSubmitButton
                loading={loading}
                isBrowseAction={isBrowseAction}
                onCancel={onCancel}
              />
            </div>
          </form>

          {onStructuredParamsChange &&
            (smartQuery.pastedNotice || smartQuery.suggestion) && (
              <Suspense fallback={null}>
                <SmartQueryBanner
                  pastedNotice={smartQuery.pastedNotice}
                  onChangePastedMediaType={
                    smartQuery.handleChangePastedMediaType
                  }
                  onUndoPaste={smartQuery.handleUndoPaste}
                  onDismissPasteNotice={smartQuery.handleDismissPasteNotice}
                  suggestion={smartQuery.suggestion}
                  onAcceptSuggestion={smartQuery.handleAcceptSuggestion}
                  onDismissSuggestion={smartQuery.handleDismissSuggestion}
                  onRestoreFocus={() => restoreFocus(inputRef)}
                />
              </Suspense>
            )}

          {onStructuredParamsChange && (
            <StructuredSearchControls
              value={structuredParams}
              onChange={onStructuredParamsChange}
            />
          )}

          {onCategoriesChange && (
            <ActiveCategoryChips
              selectedCategories={selectedCategories}
              indexers={indexers}
              onRemoveChip={handleRemoveCategoryChip}
              onClearAll={() => handleClearCategories()}
            />
          )}
        </div>
      );
    }
  )
);

SearchForm.displayName = "SearchForm";
