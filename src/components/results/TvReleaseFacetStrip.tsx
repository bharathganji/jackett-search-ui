import { useState } from "react";

import { Ban } from "lucide-react";

import { Select } from "@/components/ui/select";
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

import { LanguageEditionFacetStrip } from "./LanguageEditionFacetStrip";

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
  availableLanguages?: string[] | undefined;
  availableAudioFlags?: string[] | undefined;
  availableEditions?: string[] | undefined;
  availableReleaseGroups: string[];
  hasTrackerTypes: boolean;
  onAltExclude?: ((term: string) => void) | undefined;
  onBlockReleaseGroup?: ((group: string) => void) | undefined;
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
  availableLanguages = [],
  availableAudioFlags = [],
  availableEditions = [],
  availableReleaseGroups,
  hasTrackerTypes,
  onAltExclude,
  onBlockReleaseGroup,
}: TvReleaseFacetStripProps) {
  const [showAllSeasons, setShowAllSeasons] = useState(false);
  const [showAllGroups, setShowAllGroups] = useState(false);

  const hasLangEditionControls =
    availableLanguages.length > 0 ||
    availableAudioFlags.length > 0 ||
    availableEditions.length > 0 ||
    (facets.languages?.length ?? 0) > 0 ||
    (facets.audioFlags?.length ?? 0) > 0 ||
    (facets.editions?.length ?? 0) > 0;

  const hasAnyReleaseControl =
    showTvFacets ||
    availableAudio.length > 0 ||
    availableReleaseGroups.length > 0 ||
    hasTrackerTypes ||
    facets.releaseGroups.length > 0 ||
    Boolean(facets.publishAge) ||
    Boolean(facets.trackerType);

  if (!hasAnyReleaseControl && !hasLangEditionControls) {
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

  const toggleReleaseGroup = (
    e: React.MouseEvent<HTMLButtonElement>,
    group: string
  ) => {
    if (e.altKey && onAltExclude) {
      e.preventDefault();
      onAltExclude(group);
      return;
    }
    const lower = group.toLowerCase();
    onFacetsChange((prev) => {
      const current = prev.releaseGroups ?? [];
      const exists = current.some((g) => g.toLowerCase() === lower);
      const next = exists
        ? current.filter((g) => g.toLowerCase() !== lower)
        : [...current, group];
      return { ...prev, releaseGroups: next };
    });
  };

  const visibleSeasons = showAllSeasons
    ? availableSeasons
    : availableSeasons.slice(0, 12);

  const mergedGroups = [...availableReleaseGroups];
  for (const activeGrp of facets.releaseGroups ?? []) {
    if (
      !mergedGroups.some((g) => g.toLowerCase() === activeGrp.toLowerCase())
    ) {
      mergedGroups.unshift(activeGrp);
    }
  }
  const visibleGroups = showAllGroups
    ? mergedGroups
    : mergedGroups.slice(0, 10);

  return (
    <div className="space-y-1.5">
      {hasAnyReleaseControl && (
        <div
          role="group"
          aria-label="TV and release metadata filters"
          className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide scroll-fade-r-mobile pb-0.5 pr-6 sm:flex-wrap sm:overflow-visible sm:pr-0"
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
                        : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
                    }`}
                  >
                    {PACK_MODE_LABELS[mode]} ({count})
                  </button>
                );
              })}

              {visibleSeasons.map((season) => {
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
                        : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
                    }`}
                  >
                    S{String(season).padStart(2, "0")} ({count})
                  </button>
                );
              })}
              {availableSeasons.length > 12 && (
                <button
                  type="button"
                  onClick={() => setShowAllSeasons((prev) => !prev)}
                  aria-expanded={showAllSeasons}
                  className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border border-dashed border-control-border bg-background text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors"
                >
                  {showAllSeasons
                    ? "Show fewer seasons"
                    : `+${availableSeasons.length - 12} seasons`}
                </button>
              )}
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
                        : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
                    }`}
                  >
                    {audio} ({count})
                  </button>
                );
              })}
            </>
          )}

          {mergedGroups.length > 0 && (
            <>
              <span
                aria-hidden="true"
                className="mx-1 h-4 w-px bg-border/60 shrink-0"
              />
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-muted-foreground pr-0.5">
                Groups
              </span>
              {visibleGroups.map((grp) => {
                const active = (facets.releaseGroups ?? []).some(
                  (g) => g.toLowerCase() === grp.toLowerCase()
                );
                const count =
                  facetCounts.releaseGroups[grp.toLowerCase()] ??
                  facetCounts.releaseGroups[grp] ??
                  0;
                if (count === 0 && !active) return null;
                return (
                  <span key={grp} className="shrink-0 ui-split-pill">
                    <button
                      type="button"
                      aria-pressed={active}
                      title="Click to filter · Alt+click to exclude"
                      onClick={(e) => toggleReleaseGroup(e, grp)}
                      className={`ui-split-pill-action px-2.5 py-1 text-[11px] font-semibold font-mono border transition-colors ${
                        onBlockReleaseGroup
                          ? "rounded-l-full border-r-0"
                          : "rounded-full"
                      } ${
                        active
                          ? "bg-primary text-primary-foreground border-primary shadow-xs"
                          : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
                      }`}
                    >
                      {grp} ({count})
                    </button>
                    {onBlockReleaseGroup && (
                      <button
                        type="button"
                        aria-label={`Block group ${grp} globally`}
                        title={`Block ${grp} globally`}
                        onClick={() => onBlockReleaseGroup(grp)}
                        className="ui-split-pill-action rounded-r-full border border-control-border bg-background px-1.5 py-1 text-muted-foreground hover:bg-destructive hover:text-destructive-foreground hover:border-destructive transition-colors"
                      >
                        <Ban className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}
                  </span>
                );
              })}
              {mergedGroups.length > 10 && (
                <button
                  type="button"
                  onClick={() => setShowAllGroups((prev) => !prev)}
                  aria-expanded={showAllGroups}
                  className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border border-dashed border-control-border bg-background text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors"
                >
                  {showAllGroups
                    ? "Fewer groups"
                    : `+${mergedGroups.length - 10} groups`}
                </button>
              )}
            </>
          )}

          <span
            aria-hidden="true"
            className="mx-1 h-4 w-px bg-border/60 shrink-0"
          />
          <Select
            size="pill"
            aria-label="Filter by publish age"
            value={facets.publishAge ?? ""}
            onChange={(e) =>
              onFacetsChange((prev) => ({
                ...prev,
                publishAge: (e.target.value as PublishAgePreset) || null,
              }))
            }
            className="shrink-0"
          >
            <option value="">Any Age</option>
            {PUBLISH_AGE_FACET_OPTIONS.map((age) => (
              <option key={age} value={age}>
                Last {AGE_LABELS[age]} ({facetCounts.publishAge[age] ?? 0})
              </option>
            ))}
          </Select>

          {(hasTrackerTypes || facets.trackerType) && (
            <Select
              size="pill"
              aria-label="Filter by tracker type"
              value={facets.trackerType ?? ""}
              onChange={(e) =>
                onFacetsChange((prev) => ({
                  ...prev,
                  trackerType: (e.target.value as TrackerTypeFilter) || null,
                }))
              }
              className="shrink-0"
            >
              <option value="">All Trackers</option>
              {TRACKER_TYPE_FACET_OPTIONS.map((tt) => (
                <option key={tt} value={tt}>
                  {tt === "public" ? "Public" : "Private"} (
                  {facetCounts.trackerType[tt] ?? 0})
                </option>
              ))}
            </Select>
          )}
        </div>
      )}

      <LanguageEditionFacetStrip
        facets={facets}
        onFacetsChange={onFacetsChange}
        facetCounts={facetCounts}
        availableLanguages={availableLanguages}
        availableAudioFlags={availableAudioFlags}
        availableEditions={availableEditions}
        onAltExclude={onAltExclude}
      />
    </div>
  );
}
