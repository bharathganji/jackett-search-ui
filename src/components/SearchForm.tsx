import { forwardRef, memo, useImperativeHandle, useRef, useState } from "react";

import { ChevronDown, Loader2, Search, Tag } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { TORZNAB_CATEGORIES } from "@/types/search";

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
      const inputRef = useRef<HTMLInputElement | null>(null);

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

      const handleClear = () => {
        setQuery("");
        inputRef.current?.focus();
      };

      const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSubmit(query);
      };

      const activeCategoryValue =
        selectedCategories.length > 0 ? String(selectedCategories[0]) : "";

      const handleCategoryChange = (
        e: React.ChangeEvent<HTMLSelectElement>
      ) => {
        if (!onCategoriesChange) return;
        const val = e.target.value;
        if (!val) {
          onCategoriesChange([]);
        } else {
          const parsed = Number(val);
          if (Number.isInteger(parsed)) {
            onCategoriesChange([parsed]);
          }
        }
      };

      return (
        <search role="search" aria-label="Torrent search" className="w-full">
          <form onSubmit={handleSubmit} className="w-full">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <SearchInput
                ref={inputRef}
                label="Search torrents"
                className="flex-1"
                inputClassName="relative w-full h-14 pl-6 pr-14 bg-background/80 shadow-sm border border-input rounded-full transition-all duration-300 focus:ring-4 focus:ring-ring/20 focus:border-ring text-lg backdrop-blur-sm"
                placeholder="Search for movies, TV shows, or anything..."
                disabled={loading}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onClear={handleClear}
                clearLabel="Clear search"
                clearButtonClassName="right-4 h-8 w-8"
              />

              {onCategoriesChange && (
                <div className="relative flex items-center sm:w-auto w-full">
                  <Tag
                    className="h-4 w-4 text-muted-foreground pointer-events-none absolute left-4"
                    aria-hidden="true"
                  />
                  <select
                    aria-label="Search category"
                    disabled={loading}
                    value={activeCategoryValue}
                    onChange={handleCategoryChange}
                    className="appearance-none w-full sm:w-auto h-14 pl-10 pr-10 rounded-full border border-input bg-background/80 text-sm font-semibold text-foreground shadow-sm transition-all focus:outline-none focus:ring-4 focus:ring-ring/20 focus:border-ring cursor-pointer disabled:opacity-50"
                  >
                    <option value="">All Categories</option>
                    {TORZNAB_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={String(cat.id)}>
                        {cat.label} ({cat.id})
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="h-4 w-4 text-muted-foreground pointer-events-none absolute right-3.5"
                    aria-hidden="true"
                  />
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
        </search>
      );
    }
  )
);

SearchForm.displayName = "SearchForm";
