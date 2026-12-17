import { type RefObject, useCallback, useRef } from "react";

import { Loader2, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  type FacetMatchCounts,
  HDR_FACET_OPTIONS,
  SOURCE_FACET_OPTIONS,
} from "@/hooks/useFilteredResults";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type { SizePreset, StructuredFacetFilters } from "@/types/search";

const MIN_SEEDER_PRESETS = [5, 20, 50] as const;
const SIZE_PRESETS: Array<{ key: SizePreset; label: string }> = [
  { key: "lt2", label: "< 2 GB" },
  { key: "2to10", label: "2-10 GB" },
  { key: "gt10", label: "10+ GB" },
];
const QUALITY_CHIPS = ["2160p", "1080p", "720p"] as const;
const CODEC_CHIPS = ["HEVC", "x264", "REMUX"] as const;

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
  hasFreeleech: boolean;
  availableYears: number[];
}

export function ResultsFacetToolbar({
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
  hasFreeleech,
  availableYears,
}: ResultsFacetToolbarProps) {
  const exclusionRemoveRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const { restoreFocus } = useFocusRestoration();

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

  const handleToggleTag = (
    field: "qualities" | "codecs" | "sources" | "hdr",
    tag: string
  ) => {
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
            onChange={(e) => onFilterInputChange(e.target.value)}
            aria-label="Fuzzy filter search results"
            className="h-10 pl-10 pr-12 text-sm bg-secondary/30 border-input rounded-full transition-all duration-200 focus:ring-2 focus:ring-primary/40 focus:border-primary shadow-sm"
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
            className="h-10 px-4 text-xs font-bold uppercase tracking-wider text-destructive bg-destructive/5 hover:bg-destructive/15 rounded-full whitespace-nowrap transition-all border border-destructive/20 w-full sm:w-auto"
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
              className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 text-destructive pl-2.5 pr-1 py-0.5 text-[11px] font-semibold font-mono"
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
                className="rounded-full text-destructive hover:bg-destructive/20 hover:text-destructive"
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
          className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5 sm:flex-wrap sm:overflow-visible flex-1 min-w-0"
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
                  ? "bg-background text-muted-foreground border-border/50 hover:bg-secondary/60"
                  : "bg-background text-foreground/80 border-border/70 hover:bg-secondary/60"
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
                : "bg-background text-foreground/80 border-border/70 hover:bg-secondary/60"
            }`}
          >
            {facets.minSeeders !== null
              ? `Min seeds: ${facets.minSeeders}+ (${facetCounts.minSeeders[facets.minSeeders] ?? 0})`
              : "Min seeds"}
          </button>

          <span
            aria-hidden="true"
            className="mx-1 h-4 w-px bg-border/60 shrink-0"
          />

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
                  }))
                }
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-background text-foreground/80 border-border/70 hover:bg-secondary/60"
                }`}
              >
                {label} ({count})
              </button>
            );
          })}

          {/* Video Facet Groups (hidden for non-video results unless active) */}
          {showVideoFacetGroups && (
            <>
              <span
                aria-hidden="true"
                className="mx-1 h-4 w-px bg-border/60 shrink-0"
              />

              {QUALITY_CHIPS.map((q) => {
                const active = facets.qualities.includes(q);
                const count = facetCounts.qualities[q] ?? 0;
                return (
                  <button
                    key={q}
                    type="button"
                    aria-pressed={active}
                    disabled={count === 0 && !active}
                    onClick={() => handleToggleTag("qualities", q)}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                      active
                        ? "bg-primary text-primary-foreground border-primary shadow-xs"
                        : "bg-background text-foreground/80 border-border/70 hover:bg-secondary/60"
                    }`}
                  >
                    {q} ({count})
                  </button>
                );
              })}

              {CODEC_CHIPS.map((c) => {
                const active = facets.codecs.includes(c);
                const count = facetCounts.codecs[c] ?? 0;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={active}
                    disabled={count === 0 && !active}
                    onClick={() => handleToggleTag("codecs", c)}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                      active
                        ? "bg-primary text-primary-foreground border-primary shadow-xs"
                        : "bg-background text-foreground/80 border-border/70 hover:bg-secondary/60"
                    }`}
                  >
                    {c} ({count})
                  </button>
                );
              })}

              {SOURCE_FACET_OPTIONS.map((s) => {
                const active = facets.sources.includes(s);
                const count = facetCounts.sources[s] ?? 0;
                if (count === 0 && !active) return null;
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleTag("sources", s)}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                      active
                        ? "bg-primary text-primary-foreground border-primary shadow-xs"
                        : "bg-background text-foreground/80 border-border/70 hover:bg-secondary/60"
                    }`}
                  >
                    {s} ({count})
                  </button>
                );
              })}

              {HDR_FACET_OPTIONS.map((h) => {
                const active = facets.hdr.includes(h);
                const count = facetCounts.hdr[h] ?? 0;
                if (count === 0 && !active) return null;
                return (
                  <button
                    key={h}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleTag("hdr", h)}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                      active
                        ? "bg-primary text-primary-foreground border-primary shadow-xs"
                        : "bg-background text-foreground/80 border-border/70 hover:bg-secondary/60"
                    }`}
                  >
                    {h} ({count})
                  </button>
                );
              })}
            </>
          )}

          {(hasFreeleech || facets.freeleechOnly) && (
            <>
              <span
                aria-hidden="true"
                className="mx-1 h-4 w-px bg-border/60 shrink-0"
              />
              <button
                type="button"
                aria-pressed={facets.freeleechOnly}
                disabled={facetCounts.freeleech === 0 && !facets.freeleechOnly}
                onClick={() =>
                  onFacetsChange((prev) => ({
                    ...prev,
                    freeleechOnly: !prev.freeleechOnly,
                  }))
                }
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  facets.freeleechOnly
                    ? "bg-badge-success text-badge-success-foreground border-badge-success shadow-xs"
                    : "bg-background text-badge-success-soft-foreground border-badge-success-soft-border hover:bg-badge-success-soft/50"
                }`}
              >
                Freeleech ({facetCounts.freeleech})
              </button>
            </>
          )}

          {availableYears.length > 0 && (
            <>
              <span
                aria-hidden="true"
                className="mx-1 h-4 w-px bg-border/60 shrink-0"
              />
              <select
                aria-label="Filter by year"
                value={facets.year !== null ? String(facets.year) : ""}
                onChange={(e) => {
                  const val = e.target.value;
                  onFacetsChange((prev) => ({
                    ...prev,
                    year: val ? Number(val) : null,
                  }));
                }}
                className="shrink-0 rounded-full border border-border/70 bg-background py-1 pl-2.5 pr-6 text-[11px] font-semibold text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
              >
                <option value="">All Years</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={String(yr)}>
                    Year: {yr}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      </div>
    </>
  );
}
