import { forwardRef, memo, useImperativeHandle, useRef, useState } from "react";

import { Loader2, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";

export interface SearchFormHandle {
  focus: () => void;
  setQuery: (value: string) => void;
}

interface SearchFormProps {
  onSubmit: (query: string) => void;
  onCancel: () => void;
  loading: boolean;
  initialValue?: string;
}

export const SearchForm = memo(
  forwardRef<SearchFormHandle, SearchFormProps>(
    ({ onSubmit, onCancel, loading, initialValue = "" }, ref) => {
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

      return (
        <search role="search" aria-label="Torrent search" className="w-full">
          <form onSubmit={handleSubmit} className="w-full">
            <div className="flex flex-col sm:flex-row gap-4 items-center">
              <SearchInput
                ref={inputRef}
                label="Search torrents"
                className="flex-1"
                inputClassName="relative w-full h-14 pl-6 pr-14 bg-background/80 shadow-sm border border-border/80 rounded-full transition-all duration-300 focus:ring-4 focus:ring-ring/20 focus:border-ring text-lg backdrop-blur-sm"
                placeholder="Search for movies, TV shows, or anything..."
                disabled={loading}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onClear={handleClear}
                clearLabel="Clear search"
                clearButtonClassName="right-4 h-8 w-8"
              />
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
