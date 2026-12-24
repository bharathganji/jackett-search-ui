import { memo, useCallback, useMemo, useRef, useState } from "react";

import type { DownloadTorrentItem } from "@/lib/api";
import type { QualityProfile } from "@/lib/qualityProfiles";
import {
  type TvCoverageMatrixData,
  buildTvSeasonCoverage,
} from "@/lib/tvEpisodeCoverage";
import type {
  JackettSearchResult,
  StructuredFacetFilters,
} from "@/types/search";

import { TvEpisodeCoverageMatrix } from "./TvEpisodeCoverageMatrix";

export interface TvEpisodeCoverageSectionProps {
  results: readonly JackettSearchResult[];
  activeQualityProfile: QualityProfile;
  liveQueueTorrents?: readonly DownloadTorrentItem[] | undefined;
  liveInfoHashes?: ReadonlySet<string> | undefined;
  facets: StructuredFacetFilters;
  onFacetsChange: (
    updater:
      | StructuredFacetFilters
      | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
  ) => void;
  onStageMissingEpisodes?:
    ((results: JackettSearchResult[]) => void) | undefined;
  isStreaming?: boolean | undefined;
}

function hasSameQueueMembership(
  prev: readonly DownloadTorrentItem[] | undefined,
  next: readonly DownloadTorrentItem[] | undefined
): boolean {
  if (prev === next) return true;
  if (!prev || !next) return false;
  if (prev.length !== next.length) return false;
  for (let i = 0; i < prev.length; i++) {
    const a = prev[i]!;
    const b = next[i]!;
    if (a.info_hash !== b.info_hash || a.name !== b.name) {
      return false;
    }
  }
  return true;
}

export const TvEpisodeCoverageSection = memo(function TvEpisodeCoverageSection({
  results,
  activeQualityProfile,
  liveQueueTorrents,
  liveInfoHashes,
  facets,
  onFacetsChange,
  onStageMissingEpisodes,
  isStreaming = false,
}: TvEpisodeCoverageSectionProps) {
  const [expanded, setExpanded] = useState(true);
  const handleToggleExpanded = useCallback(() => {
    setExpanded((prev) => !prev);
  }, []);

  const prevQueueMembershipRef = useRef<
    readonly DownloadTorrentItem[] | undefined
  >(liveQueueTorrents);

  const stabilizedQueueTorrents = useMemo(() => {
    const prev = prevQueueMembershipRef.current;
    if (hasSameQueueMembership(prev, liveQueueTorrents)) {
      return prev;
    }
    prevQueueMembershipRef.current = liveQueueTorrents;
    return liveQueueTorrents;
  }, [liveQueueTorrents]);

  const lastCoverageRef = useRef<TvCoverageMatrixData | null>(null);

  const coverage = useMemo<TvCoverageMatrixData | null>(() => {
    if (isStreaming) {
      return null;
    }
    if (!expanded) {
      return lastCoverageRef.current;
    }
    const next = buildTvSeasonCoverage(
      results,
      activeQualityProfile,
      stabilizedQueueTorrents,
      liveInfoHashes
    );
    lastCoverageRef.current = next;
    return next;
  }, [
    isStreaming,
    expanded,
    results,
    activeQualityProfile,
    stabilizedQueueTorrents,
    liveInfoHashes,
  ]);

  if (!coverage) return null;

  return (
    <TvEpisodeCoverageMatrix
      coverage={coverage}
      facets={facets}
      onFacetsChange={onFacetsChange}
      onStageMissingEpisodes={onStageMissingEpisodes}
      expanded={expanded}
      onToggleExpanded={handleToggleExpanded}
    />
  );
});
