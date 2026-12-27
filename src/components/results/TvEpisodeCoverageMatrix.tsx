import { useState } from "react";

import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ListPlus,
  Package,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsPanel, TabsTrigger } from "@/components/ui/tabs";
import type {
  EpisodeCoverageCell,
  SeasonCoverageSummary,
  TvCoverageMatrixData,
} from "@/lib/tvEpisodeCoverage";
import type {
  JackettSearchResult,
  StructuredFacetFilters,
} from "@/types/search";

interface TvEpisodeCoverageMatrixProps {
  coverage: TvCoverageMatrixData;
  facets: StructuredFacetFilters;
  onFacetsChange: (
    updater:
      | StructuredFacetFilters
      | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
  ) => void;
  onStageMissingEpisodes?:
    ((results: JackettSearchResult[]) => void) | undefined;
  expanded?: boolean | undefined;
  onToggleExpanded?: (() => void) | undefined;
}

function formatSeasonTabLabel(season: SeasonCoverageSummary): string {
  return season.isSpecials
    ? "Specials"
    : `S${String(season.seasonNumber).padStart(2, "0")}`;
}

function formatEpisodeCode(ep: number): string {
  return `E${String(ep).padStart(2, "0")}`;
}

export function TvEpisodeCoverageMatrix({
  coverage,
  facets,
  onFacetsChange,
  onStageMissingEpisodes,
  expanded: controlledExpanded,
  onToggleExpanded,
}: TvEpisodeCoverageMatrixProps) {
  const [uncontrolledExpanded, setUncontrolledExpanded] = useState(true);
  const expanded = controlledExpanded ?? uncontrolledExpanded;
  const handleToggleExpanded = () => {
    if (onToggleExpanded) {
      onToggleExpanded();
    } else {
      setUncontrolledExpanded((prev) => !prev);
    }
  };
  const [selectedSeasonNum, setSelectedSeasonNum] = useState<number | null>(
    null
  );

  const activeSeason: SeasonCoverageSummary | undefined =
    coverage.seasons.find((s) => s.seasonNumber === selectedSeasonNum) ??
    (facets.seasons.length === 1
      ? coverage.seasons.find((s) => s.seasonNumber === facets.seasons[0])
      : undefined) ??
    coverage.seasons[0];

  if (!activeSeason) return null;

  const activeEpisodes = facets.episodes ?? [];
  const isSeasonSelectedForEpisodes =
    facets.seasons.length === 0 ||
    facets.seasons.includes(activeSeason.seasonNumber);

  const handleSelectSeasonTab = (seasonNumber: number) => {
    setSelectedSeasonNum(seasonNumber);
  };

  const handleToggleEpisode = (cell: EpisodeCoverageCell) => {
    if (cell.status === "missing") return;
    onFacetsChange((prev) => {
      const sameSeason =
        prev.seasons.length === 1 &&
        prev.seasons[0] === activeSeason.seasonNumber;
      const prevEps = sameSeason ? (prev.episodes ?? []) : [];
      const exists = prevEps.includes(cell.episodeNumber);
      const nextEps = exists
        ? prevEps.filter((e) => e !== cell.episodeNumber)
        : [...prevEps, cell.episodeNumber].sort((a, b) => a - b);

      return {
        ...prev,
        seasons:
          nextEps.length > 0 ? [activeSeason.seasonNumber] : prev.seasons,
        episodes: nextEps,
        tvMode:
          nextEps.length > 0 && prev.tvMode === "pack" ? null : prev.tvMode,
      };
    });
  };

  const handleToggleSeasonPackFilter = () => {
    onFacetsChange((prev) => {
      const isAlreadyPackForSeason =
        prev.tvMode === "pack" &&
        prev.seasons.length === 1 &&
        prev.seasons[0] === activeSeason.seasonNumber;
      if (isAlreadyPackForSeason) {
        return { ...prev, tvMode: null };
      }
      return {
        ...prev,
        tvMode: "pack",
        seasons: [activeSeason.seasonNumber],
        episodes: [],
      };
    });
  };

  const isPackFilterActive =
    facets.tvMode === "pack" &&
    facets.seasons.length === 1 &&
    facets.seasons[0] === activeSeason.seasonNumber;

  const totalCells = activeSeason.cells.length;

  return (
    <section
      aria-label="Season episode coverage matrix"
      className="rounded-xl border border-border/70 bg-secondary/20 px-3 py-2.5"
    >
      <Tabs
        value={String(activeSeason.seasonNumber)}
        onValueChange={(next) => handleSelectSeasonTab(Number(next))}
        sharedPanel
      >
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleToggleExpanded}
              aria-expanded={expanded}
              className="inline-flex items-center gap-1 text-xs font-bold text-foreground hover:text-primary transition-colors"
            >
              {expanded ? (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Season Coverage</span>
            </button>

            {/* Season Switcher */}
            <TabsList
              ariaLabel="Seasons"
              className="inline-flex items-center rounded-lg border border-border/70 bg-background/80 p-0.5"
            >
              {coverage.seasons.map((season) => {
                const isCurrent =
                  season.seasonNumber === activeSeason.seasonNumber;
                return (
                  <TabsTrigger
                    key={season.seasonNumber}
                    value={String(season.seasonNumber)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold font-mono transition-colors ${
                      isCurrent
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {formatSeasonTabLabel(season)}
                  </TabsTrigger>
                );
              })}
            </TabsList>

            {/* Inline Coverage Summary */}
            {totalCells > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <span className="font-mono tabular-nums text-foreground/90">
                  {activeSeason.availableCount}/{totalCells} available
                </span>
                {activeSeason.inClientCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-badge-success-soft-foreground">
                      {activeSeason.inClientCount} in client
                    </span>
                  </>
                )}
                {activeSeason.missingCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-badge-warning-soft-foreground">
                      {activeSeason.missingCount} missing
                    </span>
                  </>
                )}
              </div>
            )}

            {/* Season Pack Callout Pill */}
            {activeSeason.seasonPacks.length > 0 && (
              <button
                type="button"
                aria-pressed={isPackFilterActive}
                onClick={handleToggleSeasonPackFilter}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                  isPackFilterActive
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background/80 text-foreground/85 border-control-border hover:bg-secondary/60"
                }`}
              >
                <Package className="h-3 w-3" aria-hidden="true" />
                <span>
                  Season Pack Available
                  {activeSeason.bestSeasonPackResolution
                    ? ` (${activeSeason.bestSeasonPackResolution})`
                    : ""}
                </span>
              </button>
            )}
          </div>

          {/* Queue Missing Episodes CTA (stages into BulkActionBar, never auto-sends) */}
          {activeSeason.queueableMissingResults.length > 0 &&
            onStageMissingEpisodes && (
              <Button
                type="button"
                size="sm"
                variant="default"
                onClick={() =>
                  onStageMissingEpisodes(activeSeason.queueableMissingResults)
                }
                className="h-7 px-2.5 text-[11px] font-semibold rounded-lg gap-1.5"
              >
                <ListPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Queue missing episodes (
                  {activeSeason.queueableMissingResults.length})
                </span>
              </Button>
            )}
        </div>

        {/* Episode Grid */}
        <TabsPanel
          className={
            expanded && totalCells > 0
              ? "grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 mt-2.5"
              : "hidden"
          }
        >
          {expanded &&
            totalCells > 0 &&
            activeSeason.cells.map((cell) => {
              const isSelected =
                isSeasonSelectedForEpisodes &&
                activeEpisodes.includes(cell.episodeNumber);
              const isInClient = cell.status === "in_client";
              const isMissing = cell.status === "missing";
              const epLabel = formatEpisodeCode(cell.episodeNumber);

              const cardClass = isSelected
                ? "border-primary bg-primary/15 text-foreground shadow-xs"
                : isInClient
                  ? "border-control-border-success bg-badge-success-soft/70 text-foreground hover:bg-badge-success-soft"
                  : isMissing
                    ? "border-dashed border-badge-warning-soft-border bg-badge-warning-soft/50 text-muted-foreground cursor-not-allowed opacity-85"
                    : "border-control-border bg-background/80 text-foreground hover:border-control-border-primary hover:bg-secondary/40";

              return (
                <button
                  key={cell.episodeNumber}
                  type="button"
                  disabled={isMissing}
                  aria-pressed={isSelected}
                  onClick={() => handleToggleEpisode(cell)}
                  className={`flex flex-col justify-between rounded-lg border px-2.5 py-2 text-left transition-colors ${cardClass}`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span className="font-mono text-xs font-bold">
                      {epLabel}
                    </span>{" "}
                    {isSelected ? (
                      <span className="rounded-md border border-badge-primary-soft-border bg-badge-primary-soft px-1.5 py-0.5 text-[10px] font-bold text-badge-primary-soft-foreground">
                        Active
                      </span>
                    ) : isInClient ? (
                      <CheckCircle2
                        className="h-3.5 w-3.5 text-badge-success-soft-foreground shrink-0"
                        aria-hidden="true"
                      />
                    ) : isMissing ? (
                      <AlertTriangle
                        className="h-3.5 w-3.5 text-badge-warning-soft-foreground shrink-0"
                        aria-hidden="true"
                      />
                    ) : cell.bestResolution ? (
                      <span className="font-mono text-[10px] font-semibold text-muted-foreground">
                        {cell.bestResolution}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-1 space-y-0.5 text-[11px] leading-tight">
                    {isInClient && (
                      <div className="font-semibold text-badge-success-soft-foreground">
                        In Client
                      </div>
                    )}
                    {isMissing && (
                      <div className="font-semibold text-badge-warning-soft-foreground">
                        Missing
                      </div>
                    )}
                    {isSelected && cell.resolutions.length > 0 && (
                      <div className="font-mono text-[10px] text-muted-foreground">
                        {cell.resolutions.slice(0, 2).join(" · ")}
                      </div>
                    )}
                    <div className="font-mono text-[10px] text-muted-foreground tabular-nums">
                      {isInClient && cell.bestResolution
                        ? cell.bestResolution
                        : `${cell.releaseCount} ${cell.releaseCount === 1 ? "release" : "releases"}`}
                    </div>
                  </div>
                </button>
              );
            })}
        </TabsPanel>
      </Tabs>
    </section>
  );
}
