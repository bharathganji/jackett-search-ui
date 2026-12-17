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

import {
  ArrowRight,
  ChevronDown,
  Clock,
  Loader2,
  Search,
  Tag,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopoverDialog } from "@/components/ui/popover-dialog";
import { PopoverTriggerButton } from "@/components/ui/popover-trigger";
import { SearchInput } from "@/components/ui/search-input";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import { useRecentSearches } from "@/hooks/useRecentSearches";
import {
  MAX_TORZNAB_CATEGORIES,
  TORZNAB_CATEGORY_GROUPS,
  getTorznabCategoryLabel,
} from "@/types/search";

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
}

const MAX_SUGGESTIONS = 8;

interface SuggestionItem {
  text: string;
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
      },
      ref
    ) => {
      const [query, setQuery] = useState(initialValue);
      const [dropdownOpen, setDropdownOpen] = useState(false);
      const [activeRow, setActiveRow] = useState(-1);
      const [activeCol, setActiveCol] = useState<0 | 1>(0);
      const [catPopoverOpen, setCatPopoverOpen] = useState(false);
      const [catFilter, setCatFilter] = useState("");

      const inputRef = useRef<HTMLInputElement | null>(null);
      const comboboxWrapperRef = useRef<HTMLDivElement | null>(null);
      const catTriggerRef = useRef<HTMLButtonElement | null>(null);
      const catFilterInputRef = useRef<HTMLInputElement | null>(null);
      const activeCatChipRefs = useRef<Array<HTMLButtonElement | null>>([]);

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
        const seen = new Set<string>();

        for (const recent of recentSearches) {
          if (!needle || recent.toLowerCase().includes(needle)) {
            const key = recent.toLowerCase();
            if (!seen.has(key)) {
              seen.add(key);
              items.push({ text: recent });
            }
          }
          if (items.length >= MAX_SUGGESTIONS) return items;
        }

        return items;
      }, [query, recentSearches]);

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

      const submitQuery = useCallback(
        (value: string) => {
          const trimmed = value.trim();
          setDropdownOpen(false);
          setActiveRow(-1);
          setActiveCol(0);
          setCatPopoverOpen(false);
          if (!trimmed) return;
          onSubmit(trimmed);
        },
        [onSubmit]
      );

      const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        submitQuery(query);
      };

      const handleRemoveRecent = useCallback(
        (text: string) => {
          removeFromRecentSearches(text);
          restoreFocus(() => inputRef.current);
        },
        [removeFromRecentSearches, restoreFocus]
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
              handleRemoveRecent(selected.text);
            } else {
              setQuery(selected.text);
              submitQuery(selected.text);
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
        (catId: number, index: number) => {
          toggleCategory(catId);
          restoreFocus(() => {
            const remaining = activeCatChipRefs.current.filter(
              (el): el is HTMLButtonElement => Boolean(el && el.isConnected)
            );
            if (remaining.length > 0) {
              return remaining[Math.min(index, remaining.length - 1)] ?? null;
            }
            return catTriggerRef.current;
          });
        },
        [restoreFocus, toggleCategory]
      );

      const handleClearCategoriesFromPopover = useCallback(() => {
        if (!onCategoriesChange) return;
        onCategoriesChange([]);
        restoreFocus(() => catFilterInputRef.current ?? catTriggerRef.current);
      }, [onCategoriesChange, restoreFocus]);

      const handleClearCategoriesFromChips = useCallback(() => {
        if (!onCategoriesChange) return;
        onCategoriesChange([]);
        restoreFocus(() => catTriggerRef.current);
      }, [onCategoriesChange, restoreFocus]);

      const filteredCategoryGroups = useMemo(() => {
        const needle = catFilter.trim().toLowerCase();
        if (!needle) return TORZNAB_CATEGORY_GROUPS;
        return TORZNAB_CATEGORY_GROUPS.map((group) => {
          const parentMatches =
            group.label.toLowerCase().includes(needle) ||
            String(group.id).includes(needle);
          const matchingSubs = group.subcategories.filter(
            (sub) =>
              sub.label.toLowerCase().includes(needle) ||
              String(sub.id).includes(needle)
          );
          if (!parentMatches && matchingSubs.length === 0) return null;
          return {
            ...group,
            subcategories: parentMatches ? group.subcategories : matchingSubs,
          };
        }).filter(
          (g): g is (typeof TORZNAB_CATEGORY_GROUPS)[number] => g !== null
        );
      }, [catFilter]);

      const categoryButtonLabel = useMemo(() => {
        if (selectedCategories.length === 0) return "All Categories";
        if (selectedCategories.length === 1) {
          return getTorznabCategoryLabel(selectedCategories[0]!);
        }
        return `${selectedCategories.length} Categories`;
      }, [selectedCategories]);

      activeCatChipRefs.current.length = selectedCategories.length;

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

                {/* Inline submit button during active streaming so user can immediately restart */}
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

                {/* Autocomplete Suggestions Grid Dropdown (Recent Searches Only) */}
                {gridVisible && (
                  <div className="absolute left-0 right-0 mt-2 z-40 rounded-2xl border border-border bg-background shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                    <div className="flex items-center justify-between px-4 py-2 border-b border-border/50 bg-secondary/20">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        Recent Searches
                      </span>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={handleClearHistory}
                        className="text-[11px] font-semibold text-muted-foreground hover:text-destructive transition-colors"
                      >
                        Clear history
                      </button>
                    </div>
                    <div
                      id={gridId}
                      role="grid"
                      aria-label="Recent search suggestions"
                      className="max-h-72 overflow-y-auto py-1"
                    >
                      {suggestions.map((item, idx) => {
                        const isLabelActive =
                          idx === activeRow && activeCol === 0;
                        const isRemoveActive =
                          idx === activeRow && activeCol === 1;
                        return (
                          <div
                            key={item.text}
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
                              className={`flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer rounded px-1 py-0.5 ${
                                isLabelActive ? "ring-1 ring-primary/40" : ""
                              }`}
                              onMouseEnter={() => {
                                setActiveRow(idx);
                                setActiveCol(0);
                              }}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setQuery(item.text);
                                submitQuery(item.text);
                              }}
                            >
                              <Clock
                                className="h-3.5 w-3.5 text-muted-foreground shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate">
                                {renderHighlightedMatch(item.text, query)}
                              </span>
                            </div>

                            <div
                              id={`${gridId}-cell-${idx}-1`}
                              role="gridcell"
                              aria-selected={isRemoveActive}
                              className="shrink-0"
                            >
                              <Button
                                type="button"
                                variant="ghost"
                                size="minIcon"
                                tabIndex={-1}
                                aria-label={`Remove ${item.text} from recent searches`}
                                className={`rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 ${
                                  isRemoveActive
                                    ? "ring-2 ring-primary bg-destructive/10 text-destructive"
                                    : ""
                                }`}
                                onMouseEnter={() => {
                                  setActiveRow(idx);
                                  setActiveCol(1);
                                }}
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveRecent(item.text);
                                }}
                              >
                                <X className="h-3 w-3" aria-hidden="true" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Multi-Select Curated Torznab Category & Subcategory Popover */}
              {onCategoriesChange && (
                <div className="relative sm:w-auto w-full">
                  <PopoverTriggerButton
                    ref={catTriggerRef}
                    open={catPopoverOpen}
                    controlsId={catPopoverId}
                    variant="outline"
                    onClick={() => setCatPopoverOpen((prev) => !prev)}
                    className={`flex items-center justify-between gap-2 w-full sm:w-auto h-14 pl-4 pr-3.5 rounded-full border bg-background/80 text-sm font-semibold text-foreground shadow-sm transition-all focus-visible:ring-4 focus-visible:ring-ring/20 focus-visible:border-ring cursor-pointer ${
                      selectedCategories.length > 0
                        ? "border-primary/60 bg-primary/5"
                        : "border-input"
                    }`}
                  >
                    <span className="relative flex items-center gap-2 truncate">
                      <Tag
                        className="h-4 w-4 text-muted-foreground shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate max-w-[160px]">
                        {categoryButtonLabel}
                      </span>
                      <span className="sr-only"> search categories</span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform ${
                        catPopoverOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </PopoverTriggerButton>

                  <PopoverDialog
                    open={catPopoverOpen}
                    onClose={() => setCatPopoverOpen(false)}
                    triggerRef={catTriggerRef}
                    initialFocusRef={catFilterInputRef}
                    id={catPopoverId}
                    ariaLabel="Select Torznab categories"
                    className="absolute right-0 mt-2 w-full sm:w-80 rounded-2xl border border-border bg-background shadow-2xl z-40 p-3 space-y-2.5 animate-in fade-in zoom-in-95 duration-150"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Torznab Categories ({selectedCategories.length}/
                        {MAX_TORZNAB_CATEGORIES})
                      </span>
                      {selectedCategories.length > 0 && (
                        <button
                          type="button"
                          onClick={handleClearCategoriesFromPopover}
                          className="text-xs font-semibold text-destructive hover:underline"
                        >
                          Clear all
                        </button>
                      )}
                    </div>

                    <Input
                      ref={catFilterInputRef}
                      type="text"
                      value={catFilter}
                      onChange={(e) => setCatFilter(e.target.value)}
                      placeholder="Filter categories (e.g. UHD, Anime, 2045)..."
                      aria-label="Filter categories"
                      className="h-8 text-xs rounded-lg"
                    />

                    <div className="max-h-64 overflow-y-auto pr-1 space-y-2.5">
                      {filteredCategoryGroups.length === 0 ? (
                        <p className="text-xs text-muted-foreground text-center py-4">
                          No matching categories
                        </p>
                      ) : (
                        filteredCategoryGroups.map((group) => {
                          const parentChecked = selectedCategories.includes(
                            group.id
                          );
                          return (
                            <div key={group.id} className="space-y-1">
                              <label className="flex items-center gap-2 min-h-7 px-1.5 py-1 rounded-md hover:bg-muted/50 cursor-pointer text-xs font-bold text-foreground">
                                <input
                                  type="checkbox"
                                  checked={parentChecked}
                                  onChange={() => toggleCategory(group.id)}
                                  aria-label={group.label}
                                  className="h-4 w-4 rounded accent-primary cursor-pointer"
                                />
                                <span>{group.label}</span>
                                <span className="ml-auto text-[10px] font-mono text-muted-foreground">
                                  {group.id}
                                </span>
                              </label>
                              <div className="pl-5 grid grid-cols-1 gap-0.5">
                                {group.subcategories.map((sub) => {
                                  const subChecked =
                                    selectedCategories.includes(sub.id);
                                  return (
                                    <label
                                      key={sub.id}
                                      className="flex items-center gap-2 min-h-7 px-1.5 py-1 rounded-md hover:bg-muted/50 cursor-pointer text-xs text-foreground/85"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={subChecked}
                                        onChange={() => toggleCategory(sub.id)}
                                        aria-label={sub.label}
                                        className="h-4 w-4 rounded accent-primary cursor-pointer"
                                      />
                                      <span className="truncate">
                                        {sub.label}
                                      </span>
                                      <span className="ml-auto text-[10px] font-mono text-muted-foreground">
                                        {sub.id}
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </PopoverDialog>
                </div>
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

          {/* Active Category Chips below search bar */}
          {onCategoriesChange && selectedCategories.length > 0 && (
            <div
              role="group"
              aria-label="Active search categories"
              className="flex flex-wrap items-center gap-1.5 px-1"
            >
              {selectedCategories.map((catId, index) => {
                const label = getTorznabCategoryLabel(catId);
                return (
                  <span
                    key={catId}
                    className="inline-flex items-center gap-1 rounded-full bg-badge-info text-badge-info-foreground border border-badge-info-border pl-2.5 pr-1 py-0.5 text-xs font-semibold"
                  >
                    <span>
                      {label} ({catId})
                    </span>
                    <Button
                      ref={(el) => {
                        activeCatChipRefs.current[index] = el;
                      }}
                      type="button"
                      variant="ghost"
                      size="minIcon"
                      aria-label={`Remove category ${label}`}
                      onClick={() => handleRemoveCategoryChip(catId, index)}
                      className="rounded-full text-badge-info-foreground hover:bg-badge-info-border/30 hover:text-badge-info-foreground"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </Button>
                  </span>
                );
              })}

              {selectedCategories.length >= 2 && (
                <button
                  type="button"
                  onClick={handleClearCategoriesFromChips}
                  className="text-xs font-semibold text-muted-foreground hover:text-destructive px-2 py-0.5 rounded-full transition-colors"
                >
                  Clear all
                </button>
              )}
            </div>
          )}
        </div>
      );
    }
  )
);

SearchForm.displayName = "SearchForm";
