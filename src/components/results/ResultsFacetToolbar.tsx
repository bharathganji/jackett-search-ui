import {
  type RefObject,
  Suspense,
  lazy,
  memo,
  useCallback,
  useRef,
} from "react";

import { EyeOff, Loader2, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  type FacetMatchCounts,
  prefetchFuzzySearch,
} from "@/hooks/useFilteredResults";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import { toggleExclusionTerm } from "@/lib/badgeFilterActions";
import { hasTvReleaseControls } from "@/lib/facetMatching";
import type { SizePreset, StructuredFacetFilters } from "@/types/search";

import { ContextualFacetChips } from "./ContextualFacetChips";
import { CustomRangePopover } from "./CustomRangePopover";
import { VideoFacetChips } from "./VideoFacetChips";

const TvReleaseFacetStrip = lazy(() =>
  import("./TvReleaseFacetStrip").then((m) => ({
    default: m.TvReleaseFacetStrip,
  }))
);

const FACET_DIVIDER = (
  <span aria-hidden="true" className="mx-1 h-4 w-px bg-border/60 shrink-0" />
);

const MIN_SEEDER_PRESETS = [5, 20, 50] as const;
const SIZE_PRESETS: Array<{ key: SizePreset; label: string }> = [
  { key: "lt2", label: "< 2 GB" },
  { key: "2to10", label: "2-10 GB" },
  { key: "gt10", label: "10+ GB" },
];

interface ResultsFacetToolbarProps {
  filterInput: string;
  onFilterInputChange: (value: string) => void;
  filterInputRef: RefObject<HTMLInputElement | null>;
  isFiltering: boolean;
  isAnyFilterActive: boolean;
  onClearAllFilters: () => void;
  exclusions: string[];
  facets: StructuredFacetFilters;
  onFacetsChange: (
    updater:
      | StructuredFacetFilters
      | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
  ) => void;
  activeFacetCount: number;
  facetCounts: FacetMatchCounts;
  showVideoFacetGroups: boolean;
  showTvFacets?: boolean | undefined;
  availableSeasons?: number[] | undefined;
  availableAudio?: string[] | undefined;
  availableLanguages?: string[] | undefined;
  availableAudioFlags?: string[] | undefined;
  availableEditions?: string[] | undefined;
  availableReleaseGroups?: string[] | undefined;
  contextualFacets?:
    | {
        musicFormats: string[];
        musicMedia: string[];
        bookFormats: string[];
        genres: string[];
        tags: string[];
      }
    | undefined;
  hasTrackerTypes?: boolean | undefined;
  hasFreeleech: boolean;
  availableYears: number[];
  hasClientData?: boolean | undefined;
  hiddenInResultsCount?: number | undefined;
  onRestoreHidden?: (() => void) | undefined;
  onBlockReleaseGroup?: ((group: string) => void) | undefined;
}

export const ResultsFacetToolbar = memo(function ResultsFacetToolbar(
  props: ResultsFacetToolbarProps
) {
  const {
    filterInput,
    onFilterInputChange,
    filterInputRef,
    isFiltering,
    isAnyFilterActive,
    onClearAllFilters,
    exclusions,
    facets,
    onFacetsChange,
    activeFacetCount,
    facetCounts,
    showVideoFacetGroups,
    showTvFacets = false,
    availableSeasons = [],
    availableAudio = [],
    availableLanguages = [],
    availableAudioFlags = [],
    availableEditions = [],
    availableReleaseGroups = [],
    contextualFacets,
    hasTrackerTypes = false,
    hasFreeleech,
    availableYears,
    hasClientData = false,
    hiddenInResultsCount = 0,
    onRestoreHidden,
    onBlockReleaseGroup,
  } = props;
  const exclusionRemoveRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const { restoreFocus } = useFocusRestoration();
  const showReleaseStrip = hasTvReleaseControls(props);

  const handleRemoveExcludedTerm = useCallback(
    (termToRemove: string, index: number) => {
      const lower = termToRemove.toLowerCase();
      const next = filterInput
        .trim()
        .split(/\s+/)
        .filter((tok) =>
          tok.startsWith("-") && tok.length > 1
            ? tok.slice(1).toLowerCase() !== lower
            : true
        )
        .join(" ");
      onFilterInputChange(next);
      restoreFocus(() => {
        const remaining = exclusionRemoveRefs.current.filter(
          (el): el is HTMLButtonElement => Boolean(el && el.isConnected)
        );
        if (remaining.length > 0) {
          return remaining[Math.min(index, remaining.length - 1)] ?? null;
        }
        return filterInputRef.current;
      });
    },
    [filterInput, filterInputRef, onFilterInputChange, restoreFocus]
  );

  const handleCycleMinSeeders = () => {
    onFacetsChange((prev) => {
      if (prev.minSeeders === null) {
        return { ...prev, minSeeders: MIN_SEEDER_PRESETS[0] };
      }
      const idx = MIN_SEEDER_PRESETS.indexOf(
        prev.minSeeders as (typeof MIN_SEEDER_PRESETS)[number]
      );
      if (idx === -1 || idx === MIN_SEEDER_PRESETS.length - 1) {
        return { ...prev, minSeeders: null };
      }
      return { ...prev, minSeeders: MIN_SEEDER_PRESETS[idx + 1] ?? null };
    });
  };

  const handleAltExclude = useCallback(
    (term: string) => {
      onFilterInputChange(toggleExclusionTerm(filterInput, term));
    },
    [filterInput, onFilterInputChange]
  );

  const handleToggleTag = (
    e: React.MouseEvent<HTMLButtonElement>,
    field: "qualities" | "codecs" | "sources" | "hdr",
    tag: string
  ) => {
    if (e.altKey) {
      e.preventDefault();
      handleAltExclude(tag);
      return;
    }
    onFacetsChange((prev) => {
      const current = prev[field];
      const next = current.includes(tag)
        ? current.filter((t) => t !== tag)
        : [...current, tag];
      return { ...prev, [field]: next };
    });
  };

  return (
    <>
      {/* Controls Row: Fuzzy Filter & Clear All Button */}
      <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 items-center">
        <div className="relative w-full group">
          <Input
            ref={filterInputRef}
            placeholder="Fuzzy filter (e.g. '1080p', 'hevc', '-cam')..."
            value={filterInput}
            onFocus={() => void prefetchFuzzySearch().catch(() => undefined)}
            onChange={(e) => onFilterInputChange(e.target.value)}
            aria-label="Fuzzy filter search results"
            className="h-10 pl-10 pr-12 text-sm bg-secondary/30 border-control-border rounded-full transition-all duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-primary shadow-sm"
          />
          <div
            aria-hidden="true"
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors"
          >
            {isFiltering ? (
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
            ) : (
              <Search className="h-4 w-4" />
            )}
          </div>
          {filterInput ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Clear filter text"
              className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 p-0 rounded-full hover:bg-destructive/10 hover:text-destructive"
              onClick={() => {
                onFilterInputChange("");
                filterInputRef.current?.focus();
              }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          ) : (
            <kbd
              aria-hidden="true"
              className="hidden sm:inline-flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-muted-foreground bg-background border border-border rounded pointer-events-none"
            >
              /
            </kbd>
          )}
        </div>

        {isAnyFilterActive && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-10 px-4 text-xs font-bold uppercase tracking-wider text-destructive bg-destructive/5 hover:bg-destructive/15 rounded-full whitespace-nowrap transition-all border border-control-border-destructive w-full sm:w-auto"
            onClick={onClearAllFilters}
          >
            Clear all filters
          </Button>
        )}
      </div>

      {/* Removable -term Exclusion Pills */}
      {exclusions.length > 0 && (
        <div
          role="group"
          aria-label="Excluded filter terms"
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="text-[11px] font-semibold text-muted-foreground">
            Excluding:
          </span>
          {exclusions.map((term, index) => (
            <span
              key={term}
              className="inline-flex items-center gap-1 rounded-full border border-badge-destructive-soft-border bg-badge-destructive-soft text-badge-destructive-soft-foreground pl-2.5 pr-1 py-0.5 text-[11px] font-semibold font-mono"
            >
              -{term}
              <Button
                ref={(el) => {
                  exclusionRemoveRefs.current[index] = el;
                }}
                type="button"
                variant="ghost"
                size="minIcon"
                onClick={() => handleRemoveExcludedTerm(term, index)}
                aria-label={`Remove exclusion -${term}`}
                className="rounded-full text-badge-destructive-soft-foreground hover:bg-badge-destructive-soft-hover hover:text-badge-destructive-soft-foreground"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </Button>
            </span>
          ))}
        </div>
      )}

      {/* Structured Facet Toolbar Row with Pinned Active Count Pill */}
      <div className="flex items-center gap-2">
        {activeFacetCount > 0 && (
          <span className="relative shrink-0 inline-flex items-center rounded-full bg-primary text-primary-foreground px-2.5 py-1 text-[11px] font-bold font-mono tabular-nums shadow-xs">
            {activeFacetCount} active
            <span className="sr-only">
              {" "}
              facet {activeFacetCount === 1 ? "filter" : "filters"}
            </span>
          </span>
        )}

        <div
          role="group"
          aria-label="Structured torrent filters"
          className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide scroll-fade-r-mobile pb-0.5 pr-6 sm:flex-wrap sm:overflow-visible sm:pr-0 flex-1 min-w-0"
        >
          {/* Health / Seeders */}
          <button
            type="button"
            aria-pressed={facets.hideDead}
            onClick={() =>
              onFacetsChange((prev) => ({
                ...prev,
                hideDead: !prev.hideDead,
              }))
            }
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
              facets.hideDead
                ? "bg-primary text-primary-foreground border-primary shadow-xs"
                : facetCounts.hideDead === 0
                  ? "bg-background text-muted-foreground border-control-border hover:bg-secondary/60"
                  : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
            }`}
          >
            Hide dead ({facetCounts.hideDead})
          </button>

          <button
            type="button"
            aria-pressed={facets.minSeeders !== null}
            onClick={handleCycleMinSeeders}
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
              facets.minSeeders !== null
                ? "bg-primary text-primary-foreground border-primary shadow-xs"
                : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
            }`}
          >
            {facets.minSeeders !== null
              ? `Min seeds: ${facets.minSeeders}+${facetCounts.minSeeders[facets.minSeeders] !== undefined ? ` (${facetCounts.minSeeders[facets.minSeeders]})` : ""}`
              : "Min seeds"}
          </button>

          {(hasClientData || facets.hideInClient) && (
            <button
              type="button"
              aria-pressed={Boolean(facets.hideInClient)}
              onClick={() =>
                onFacetsChange((prev) => ({
                  ...prev,
                  hideInClient: !prev.hideInClient,
                }))
              }
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                facets.hideInClient
                  ? "bg-primary text-primary-foreground border-primary shadow-xs"
                  : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
              }`}
            >
              Hide in client ({facetCounts.hideInClient})
            </button>
          )}

          {FACET_DIVIDER}

          {/* Size presets */}
          {SIZE_PRESETS.map(({ key, label }) => {
            const active = facets.sizePreset === key;
            const count = facetCounts.sizePreset[key] ?? 0;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                disabled={count === 0 && !active}
                onClick={() =>
                  onFacetsChange((prev) => ({
                    ...prev,
                    sizePreset: prev.sizePreset === key ? null : key,
                    minGB: prev.sizePreset === key ? prev.minGB : null,
                    maxGB: prev.sizePreset === key ? prev.maxGB : null,
                  }))
                }
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
                }`}
              >
                {label} ({count})
              </button>
            );
          })}

          <CustomRangePopover facets={facets} onFacetsChange={onFacetsChange} />

          {/* Video Facet Groups (hidden for non-video results unless active) */}
          {showVideoFacetGroups && (
            <VideoFacetChips
              facets={facets}
              facetCounts={facetCounts}
              onToggleTag={handleToggleTag}
            />
          )}

          {contextualFacets && (
            <ContextualFacetChips
              facets={facets}
              facetCounts={facetCounts}
              onFacetsChange={onFacetsChange}
              onAltExclude={handleAltExclude}
              availableMusicFormats={contextualFacets.musicFormats}
              availableMusicMedia={contextualFacets.musicMedia}
              availableBookFormats={contextualFacets.bookFormats}
              availableGenres={contextualFacets.genres}
              availableTags={contextualFacets.tags}
            />
          )}

          {(hasFreeleech || facets.freeleechOnly) && (
            <>
              {FACET_DIVIDER}
              <button
                type="button"
                aria-pressed={facets.freeleechOnly}
                disabled={facetCounts.freeleech === 0 && !facets.freeleechOnly}
                onClick={() =>
                  onFacetsChange((p) => ({
                    ...p,
                    freeleechOnly: !p.freeleechOnly,
                  }))
                }
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  facets.freeleechOnly
                    ? "bg-badge-success text-badge-success-foreground border-badge-success shadow-xs"
                    : "bg-background text-badge-success-soft-foreground border-control-border-success hover:bg-badge-success-soft/50"
                }`}
              >
                Freeleech ({facetCounts.freeleech})
              </button>
            </>
          )}

          {availableYears.length > 0 && (
            <>
              {FACET_DIVIDER}
              <Select
                size="pill"
                aria-label="Filter by year"
                value={facets.year !== null ? String(facets.year) : ""}
                onChange={(e) =>
                  onFacetsChange((p) => ({
                    ...p,
                    year: e.target.value ? Number(e.target.value) : null,
                  }))
                }
                className="shrink-0"
              >
                <option value="">All Years</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={String(yr)}>
                    Year: {yr}
                  </option>
                ))}
              </Select>
            </>
          )}
          {hiddenInResultsCount > 0 && onRestoreHidden && (
            <>
              {FACET_DIVIDER}
              <button
                type="button"
                onClick={onRestoreHidden}
                className="shrink-0 inline-flex items-center gap-1 rounded-full border border-control-border bg-secondary/40 px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-secondary/80 transition-colors"
              >
                <EyeOff className="h-3 w-3" aria-hidden="true" />
                <span>{hiddenInResultsCount} hidden · Restore</span>
              </button>
            </>
          )}
        </div>
      </div>

      {showReleaseStrip && (
        <Suspense fallback={null}>
          <TvReleaseFacetStrip
            facets={facets}
            onFacetsChange={onFacetsChange}
            facetCounts={facetCounts}
            showTvFacets={showTvFacets}
            availableSeasons={availableSeasons}
            availableAudio={availableAudio}
            availableLanguages={availableLanguages}
            availableAudioFlags={availableAudioFlags}
            availableEditions={availableEditions}
            availableReleaseGroups={availableReleaseGroups}
            hasTrackerTypes={hasTrackerTypes}
            onAltExclude={handleAltExclude}
            onBlockReleaseGroup={onBlockReleaseGroup}
          />
        </Suspense>
      )}
    </>
  );
});
