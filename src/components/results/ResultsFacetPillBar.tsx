import { memo } from "react";

import { EyeOff } from "lucide-react";

import { Select } from "@/components/ui/select";
import type { FacetMatchCounts } from "@/hooks/useFilteredResults";
import type { SizePreset, StructuredFacetFilters } from "@/types/search";

import { ContextualFacetChips } from "./ContextualFacetChips";
import { CustomRangePopover } from "./CustomRangePopover";
import { VideoFacetChips } from "./VideoFacetChips";

const FACET_DIVIDER = (
  <span aria-hidden="true" className="mx-1 h-4 w-px bg-border/60 shrink-0" />
);

const MIN_SEEDER_PRESETS = [5, 20, 50] as const;
const SIZE_PRESETS: Array<{ key: SizePreset; label: string }> = [
  { key: "lt2", label: "< 2 GB" },
  { key: "2to10", label: "2-10 GB" },
  { key: "gt10", label: "10+ GB" },
];

const facetPillClass = (active: boolean, muted = false, disableable = false) =>
  `shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
    disableable ? "disabled:opacity-40 disabled:cursor-not-allowed " : ""
  }${
    active
      ? "bg-primary text-primary-foreground border-primary shadow-xs"
      : muted
        ? "bg-background text-muted-foreground border-control-border hover:bg-secondary/60"
        : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
  }`;

export interface ResultsFacetContextualOptions {
  musicFormats: string[];
  musicMedia: string[];
  bookFormats: string[];
  genres: string[];
  tags: string[];
}

export interface ResultsFacetPillBarProps {
  facets: StructuredFacetFilters;
  onFacetsChange: (
    updater:
      | StructuredFacetFilters
      | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
  ) => void;
  activeFacetCount: number;
  facetCounts: FacetMatchCounts;
  showVideoFacetGroups: boolean;
  contextualFacets?: ResultsFacetContextualOptions | undefined;
  hasFreeleech: boolean;
  availableYears: number[];
  hasClientData: boolean;
  hiddenInResultsCount: number;
  onRestoreHidden?: (() => void) | undefined;
  onAltExclude: (term: string) => void;
}

function TrailingFacetControls({
  facets,
  facetCounts,
  hasFreeleech,
  availableYears,
  hiddenInResultsCount,
  onRestoreHidden,
  onToggleFreeleech,
  onYearChange,
}: {
  facets: StructuredFacetFilters;
  facetCounts: FacetMatchCounts;
  hasFreeleech: boolean;
  availableYears: number[];
  hiddenInResultsCount: number;
  onRestoreHidden?: (() => void) | undefined;
  onToggleFreeleech: () => void;
  onYearChange: (year: number | null) => void;
}) {
  return (
    <>
      {(hasFreeleech || facets.freeleechOnly) && (
        <>
          {FACET_DIVIDER}
          <button
            type="button"
            aria-pressed={facets.freeleechOnly}
            disabled={facetCounts.freeleech === 0 && !facets.freeleechOnly}
            onClick={onToggleFreeleech}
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
              onYearChange(e.target.value ? Number(e.target.value) : null)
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
    </>
  );
}

function SizePresetButtons({
  facets,
  facetCounts,
  onFacetsChange,
}: {
  facets: StructuredFacetFilters;
  facetCounts: FacetMatchCounts;
  onFacetsChange: ResultsFacetPillBarProps["onFacetsChange"];
}) {
  return (
    <>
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
            className={facetPillClass(active, false, true)}
          >
            {label} ({count})
          </button>
        );
      })}
    </>
  );
}

function cycleMinSeedersFacet(prev: ResultFacets): ResultFacets {
  if (prev.minSeeders === null) {
    return { ...prev, minSeeders: MIN_SEEDER_PRESETS[0] };
  }
  const idx = MIN_SEEDER_PRESETS.indexOf(
    prev.minSeeders as (typeof MIN_SEEDER_PRESETS)[number]
  );
  return {
    ...prev,
    minSeeders: idx === -1 ? null : (MIN_SEEDER_PRESETS[idx + 1] ?? null),
  };
}

function toggleTagFacet(
  prev: ResultFacets,
  field: "qualities" | "codecs" | "sources" | "hdr",
  tag: string
): ResultFacets {
  const current = prev[field];
  const next = current.includes(tag)
    ? current.filter((t) => t !== tag)
    : [...current, tag];
  return { ...prev, [field]: next };
}

export const ResultsFacetPillBar = memo(function ResultsFacetPillBar({
  facets,
  onFacetsChange,
  activeFacetCount,
  facetCounts,
  showVideoFacetGroups,
  contextualFacets,
  hasFreeleech,
  availableYears,
  hasClientData,
  hiddenInResultsCount,
  onRestoreHidden,
  onAltExclude,
}: ResultsFacetPillBarProps) {
  const handleCycleMinSeeders = () => onFacetsChange(cycleMinSeedersFacet);

  const handleToggleTag = (
    e: React.MouseEvent<HTMLButtonElement>,
    field: "qualities" | "codecs" | "sources" | "hdr",
    tag: string
  ) => {
    if (e.altKey) {
      e.preventDefault();
      onAltExclude(tag);
      return;
    }
    onFacetsChange((prev) => toggleTagFacet(prev, field, tag));
  };

  const toggleBoolFacet = (
    key: "hideDead" | "hideInClient" | "freeleechOnly"
  ) => onFacetsChange((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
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
        <button
          type="button"
          aria-pressed={facets.hideDead}
          onClick={() => toggleBoolFacet("hideDead")}
          className={facetPillClass(
            facets.hideDead,
            facetCounts.hideDead === 0
          )}
        >
          Hide dead ({facetCounts.hideDead})
        </button>

        <button
          type="button"
          aria-pressed={facets.minSeeders !== null}
          onClick={handleCycleMinSeeders}
          className={facetPillClass(facets.minSeeders !== null)}
        >
          {facets.minSeeders !== null
            ? `Min seeds: ${facets.minSeeders}+${facetCounts.minSeeders[facets.minSeeders] !== undefined ? ` (${facetCounts.minSeeders[facets.minSeeders]})` : ""}`
            : "Min seeds"}
        </button>

        {(hasClientData || facets.hideInClient) && (
          <button
            type="button"
            aria-pressed={Boolean(facets.hideInClient)}
            onClick={() => toggleBoolFacet("hideInClient")}
            className={facetPillClass(Boolean(facets.hideInClient))}
          >
            Hide in client ({facetCounts.hideInClient})
          </button>
        )}

        {FACET_DIVIDER}

        <SizePresetButtons
          facets={facets}
          facetCounts={facetCounts}
          onFacetsChange={onFacetsChange}
        />

        <CustomRangePopover facets={facets} onFacetsChange={onFacetsChange} />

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
            onAltExclude={onAltExclude}
            availableMusicFormats={contextualFacets.musicFormats}
            availableMusicMedia={contextualFacets.musicMedia}
            availableBookFormats={contextualFacets.bookFormats}
            availableGenres={contextualFacets.genres}
            availableTags={contextualFacets.tags}
          />
        )}

        <TrailingFacetControls
          facets={facets}
          facetCounts={facetCounts}
          hasFreeleech={hasFreeleech}
          availableYears={availableYears}
          hiddenInResultsCount={hiddenInResultsCount}
          onRestoreHidden={onRestoreHidden}
          onToggleFreeleech={() => toggleBoolFacet("freeleechOnly")}
          onYearChange={(year) => onFacetsChange((p) => ({ ...p, year }))}
        />
      </div>
    </div>
  );
});
