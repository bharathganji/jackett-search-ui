import {
  type FacetMatchCounts,
  PUBLISH_AGE_FACET_OPTIONS,
  TRACKER_TYPE_FACET_OPTIONS,
  TV_PACK_MODE_OPTIONS,
} from "@/hooks/useFilteredResults";
import type {
  PublishAgePreset,
  StructuredFacetFilters,
  TrackerTypeFilter,
  TvPackMode,
} from "@/types/search";

interface TvReleaseFacetStripProps {
  facets: StructuredFacetFilters;
  onFacetsChange: (
    updater:
      | StructuredFacetFilters
      | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
  ) => void;
  facetCounts: FacetMatchCounts;
  showTvFacets: boolean;
  availableSeasons: number[];
  availableAudio: string[];
  availableReleaseGroups: string[];
  hasTrackerTypes: boolean;
  onAltExclude?: ((term: string) => void) | undefined;
}

const AGE_LABELS: Record<PublishAgePreset, string> = {
  "24h": "24h",
  "7d": "7d",
  "30d": "30d",
  "1y": "1y",
};

const PACK_MODE_LABELS: Record<TvPackMode, string> = {
  pack: "Season Packs",
  episode: "Episodes",
};

export function TvReleaseFacetStrip({
  facets,
  onFacetsChange,
  facetCounts,
  showTvFacets,
  availableSeasons,
  availableAudio,
  availableReleaseGroups,
  hasTrackerTypes,
  onAltExclude,
}: TvReleaseFacetStripProps) {
  const hasAnyReleaseControl =
    showTvFacets ||
    availableAudio.length > 0 ||
    availableReleaseGroups.length > 0 ||
    hasTrackerTypes ||
    facets.releaseGroups.length > 0 ||
    Boolean(facets.publishAge) ||
    Boolean(facets.trackerType);

  if (!hasAnyReleaseControl) {
    return null;
  }

  const toggleSeason = (season: number) => {
    onFacetsChange((prev) => {
      const current = prev.seasons ?? [];
      const next = current.includes(season)
        ? current.filter((s) => s !== season)
        : [...current, season].sort((a, b) => a - b);
      return { ...prev, seasons: next };
    });
  };

  const toggleAudio = (
    e: React.MouseEvent<HTMLButtonElement>,
    audio: string
  ) => {
    if (e.altKey && onAltExclude) {
      e.preventDefault();
      onAltExclude(audio);
      return;
    }
    onFacetsChange((prev) => {
      const current = prev.audio ?? [];
      const next = current.includes(audio)
        ? current.filter((a) => a !== audio)
        : [...current, audio];
      return { ...prev, audio: next };
    });
  };

  return (
    <div
      role="group"
      aria-label="TV and release metadata filters"
      className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5 sm:flex-wrap sm:overflow-visible"
    >
      {showTvFacets && (
        <>
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-muted-foreground pr-1">
            TV &amp; Release
          </span>

          {TV_PACK_MODE_OPTIONS.map((mode) => {
            const active = facets.tvMode === mode;
            const count = facetCounts.tvMode[mode] ?? 0;
            if (count === 0 && !active) return null;
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onFacetsChange((prev) => ({
                    ...prev,
                    tvMode: prev.tvMode === mode ? null : mode,
                  }))
                }
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-background text-foreground/80 border-border/70 hover:bg-secondary/60"
                }`}
              >
                {PACK_MODE_LABELS[mode]} ({count})
              </button>
            );
          })}

          {availableSeasons.slice(0, 12).map((season) => {
            const active = (facets.seasons ?? []).includes(season);
            const count = facetCounts.seasons[season] ?? 0;
            if (count === 0 && !active) return null;
            return (
              <button
                key={season}
                type="button"
                aria-pressed={active}
                onClick={() => toggleSeason(season)}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold font-mono border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-background text-foreground/80 border-border/70 hover:bg-secondary/60"
                }`}
              >
                S{String(season).padStart(2, "0")} ({count})
              </button>
            );
          })}
        </>
      )}

      {availableAudio.length > 0 && (
        <>
          {showTvFacets && (
            <span
              aria-hidden="true"
              className="mx-1 h-4 w-px bg-border/60 shrink-0"
            />
          )}
          {availableAudio.map((audio) => {
            const active = (facets.audio ?? []).includes(audio);
            const count = facetCounts.audio[audio] ?? 0;
            if (count === 0 && !active) return null;
            return (
              <button
                key={audio}
                type="button"
                aria-pressed={active}
                title="Click to filter · Alt+click to exclude"
                onClick={(e) => toggleAudio(e, audio)}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-background text-foreground/80 border-border/70 hover:bg-secondary/60"
                }`}
              >
                {audio} ({count})
              </button>
            );
          })}
        </>
      )}

      {(availableReleaseGroups.length > 0 ||
        facets.releaseGroups.length > 0) && (
        <>
          <span
            aria-hidden="true"
            className="mx-1 h-4 w-px bg-border/60 shrink-0"
          />
          <select
            aria-label="Filter by release group"
            value={facets.releaseGroups[0] ?? ""}
            onChange={(e) =>
              onFacetsChange((prev) => ({
                ...prev,
                releaseGroups: e.target.value ? [e.target.value] : [],
              }))
            }
            className="shrink-0 rounded-full border border-border/70 bg-background py-1 pl-2.5 pr-6 text-[11px] font-semibold text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
          >
            <option value="">All Groups</option>
            {facets.releaseGroups[0] &&
              !availableReleaseGroups.some(
                (g) =>
                  g.toLowerCase() === facets.releaseGroups[0]!.toLowerCase()
              ) && (
                <option value={facets.releaseGroups[0]}>
                  Group: {facets.releaseGroups[0]}
                </option>
              )}
            {availableReleaseGroups.map((grp) => {
              const count = facetCounts.releaseGroups[grp.toLowerCase()] ?? 0;
              return (
                <option key={grp} value={grp}>
                  {grp} ({count})
                </option>
              );
            })}
          </select>
        </>
      )}

      <span
        aria-hidden="true"
        className="mx-1 h-4 w-px bg-border/60 shrink-0"
      />
      <select
        aria-label="Filter by publish age"
        value={facets.publishAge ?? ""}
        onChange={(e) =>
          onFacetsChange((prev) => ({
            ...prev,
            publishAge: (e.target.value as PublishAgePreset) || null,
          }))
        }
        className="shrink-0 rounded-full border border-border/70 bg-background py-1 pl-2.5 pr-6 text-[11px] font-semibold text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
      >
        <option value="">Any Age</option>
        {PUBLISH_AGE_FACET_OPTIONS.map((age) => (
          <option key={age} value={age}>
            Last {AGE_LABELS[age]} ({facetCounts.publishAge[age] ?? 0})
          </option>
        ))}
      </select>

      {(hasTrackerTypes || facets.trackerType) && (
        <select
          aria-label="Filter by tracker type"
          value={facets.trackerType ?? ""}
          onChange={(e) =>
            onFacetsChange((prev) => ({
              ...prev,
              trackerType: (e.target.value as TrackerTypeFilter) || null,
            }))
          }
          className="shrink-0 rounded-full border border-border/70 bg-background py-1 pl-2.5 pr-6 text-[11px] font-semibold text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
        >
          <option value="">All Trackers</option>
          {TRACKER_TYPE_FACET_OPTIONS.map((tt) => (
            <option key={tt} value={tt}>
              {tt === "public" ? "Public" : "Private"} (
              {facetCounts.trackerType[tt] ?? 0})
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
