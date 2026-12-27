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
const SIZE_PRESETS: Array<readonly [SizePreset, string]> = [
  ["lt2", "< 2 GB"],
  ["2to10", "2-10 GB"],
  ["gt10", "10+ GB"],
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

function TrailingFacetControls({ p }: { p: ResultsFacetPillBarProps }) {
  const {
    facets,
    onFacetsChange,
    facetCounts,
    hasFreeleech,
    availableYears,
    hiddenInResultsCount,
    onRestoreHidden,
  } = p;
  return (
    <>
      {(hasFreeleech || facets.freeleechOnly) && (
        <>
          {FACET_DIVIDER}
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
              onFacetsChange((prev) => ({
                ...prev,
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
    </>
  );
}

function cycleMinSeedersFacet(
  prev: StructuredFacetFilters
): StructuredFacetFilters {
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

function toggleSizePreset(
  prev: StructuredFacetFilters,
  key: SizePreset
): StructuredFacetFilters {
  const same = prev.sizePreset === key;
  return {
    ...prev,
    sizePreset: same ? null : key,
    minGB: same ? prev.minGB : null,
    maxGB: same ? prev.maxGB : null,
  };
}

function toggleTagFacet(
  prev: StructuredFacetFilters,
  field: "qualities" | "codecs" | "sources" | "hdr",
  tag: string
): StructuredFacetFilters {
  const current = prev[field];
  const next = current.includes(tag)
    ? current.filter((t) => t !== tag)
    : [...current, tag];
  return { ...prev, [field]: next };
}

function formatMinSeedersLabel(
  minSeeders: number | null,
  counts: Record<number, number>
): string {
  if (minSeeders === null) return "Min seeds";
  const count = counts[minSeeders];
  return `Min seeds: ${minSeeders}+${count !== undefined ? ` (${count})` : ""}`;
}

export const ResultsFacetPillBar = memo(function ResultsFacetPillBar(
  props: ResultsFacetPillBarProps
) {
  const {
    facets,
    onFacetsChange,
    activeFacetCount,
    facetCounts,
    showVideoFacetGroups,
    contextualFacets,
    hasClientData,
    onAltExclude,
  } = props;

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
          onClick={() => onFacetsChange(cycleMinSeedersFacet)}
          className={facetPillClass(facets.minSeeders !== null)}
        >
          {formatMinSeedersLabel(facets.minSeeders, facetCounts.minSeeders)}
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

        {SIZE_PRESETS.map(([key, label]) => {
          const active = facets.sizePreset === key;
          const count = facetCounts.sizePreset[key] ?? 0;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              disabled={count === 0 && !active}
              onClick={() => onFacetsChange((p) => toggleSizePreset(p, key))}
              className={facetPillClass(active, false, true)}
            >
              {label} ({count})
            </button>
          );
        })}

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

        <TrailingFacetControls p={props} />
      </div>
    </div>
  );
});
