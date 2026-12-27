import { Suspense, lazy, memo, useRef } from "react";

import { Film, Globe, Tv, X } from "lucide-react";

import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type { RecentSearchEntry } from "@/hooks/useRecentSearches";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import {
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  hasStructuredSearchParams,
} from "@/lib/structuredSearch";
import type { Indexer, IndexerSelectionState } from "@/types/indexer";
import type { SearchType, StructuredSearchParams } from "@/types/search";

export interface SearchFormProps {
  onSubmit: (query: string) => void;
  onBrowseLatest?: (() => void) | undefined;
  onCancel: () => void;
  loading: boolean;
  initialValue?: string;
  indexers?: Indexer[] | undefined;
  selectionState?: IndexerSelectionState | undefined;
  onSelectionChange?: ((state: IndexerSelectionState) => void) | undefined;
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

const loadStructuredSearchInputs = () =>
  import("./StructuredSearchInputs").then((m) => ({
    default: m.StructuredSearchInputs,
  }));
const StructuredSearchInputs = lazy(loadStructuredSearchInputs);

interface StructuredSearchControlsProps {
  value: StructuredSearchParams;
  onChange: (next: StructuredSearchParams) => void;
  indexers?: Indexer[] | undefined;
  selectionState?: IndexerSelectionState | undefined;
  onSelectionChange?: ((state: IndexerSelectionState) => void) | undefined;
}

const MODE_OPTIONS: ReadonlyArray<{
  id: SearchType;
  label: string;
  icon?: typeof Globe;
}> = [
  { id: "search", label: "All", icon: Globe },
  { id: "movie", label: "Movie", icon: Film },
  { id: "tvsearch", label: "TV", icon: Tv },
  { id: "music", label: "Music" },
  { id: "book", label: "Book" },
];

const MODE_KEEP: Partial<
  Record<
    SearchType,
    ReadonlyArray<Exclude<keyof StructuredSearchParams, "searchType">>
  >
> = {
  movie: ["imdbId", "tmdbId"],
  tvsearch: ["imdbId", "tmdbId", "tvdbId", "season", "ep"],
  music: ["artist", "album"],
  book: ["author", "title"],
};

export const StructuredSearchControls = memo(function StructuredSearchControls({
  value,
  onChange,
  indexers,
  selectionState,
  onSelectionChange,
}: StructuredSearchControlsProps) {
  const allModeBtnRef = useRef<HTMLButtonElement>(null);
  const { scheduleFocus } = useFocusRestoration();

  const isStructuredMode = value.searchType !== "search";
  const hasAnyStructured = hasStructuredSearchParams(value);

  const handleModeChange = (nextMode: SearchType) => {
    if (nextMode === value.searchType) return;
    const next: StructuredSearchParams = {
      ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
      searchType: nextMode,
      year: nextMode === "search" ? "" : value.year,
    };
    for (const k of MODE_KEEP[nextMode] ?? []) {
      next[k] = value[k] ?? "";
    }
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div
          role="group"
          aria-label="Media type"
          className="inline-flex flex-wrap items-center rounded-full border border-control-border bg-secondary/30 p-0.5"
        >
          {MODE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = value.searchType === opt.id;
            const preloadInputs =
              opt.id !== "search"
                ? () => void loadStructuredSearchInputs()
                : undefined;
            return (
              <button
                key={opt.id}
                ref={opt.id === "search" ? allModeBtnRef : undefined}
                type="button"
                aria-pressed={active}
                onClick={() => handleModeChange(opt.id)}
                onMouseEnter={preloadInputs}
                onFocus={preloadInputs}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        {hasAnyStructured && (
          <button
            type="button"
            onClick={() => {
              onChange({ ...DEFAULT_STRUCTURED_SEARCH_PARAMS });
              scheduleFocus(allModeBtnRef);
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            Reset structured fields
          </button>
        )}
      </div>

      {isStructuredMode && (
        <Suspense fallback={null}>
          <StructuredSearchInputs
            value={value}
            onChange={onChange}
            indexers={indexers}
            selectionState={selectionState}
            onSelectionChange={onSelectionChange}
          />
        </Suspense>
      )}
    </div>
  );
});
