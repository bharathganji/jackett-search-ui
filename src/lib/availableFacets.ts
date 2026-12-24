import {
  AUDIO_FACET_OPTIONS,
  AUDIO_FLAG_FACET_OPTIONS,
  EDITION_FACET_OPTIONS,
  LANGUAGE_FACET_OPTIONS,
} from "@/lib/facetCounts";
import {
  getEffectiveResultYear,
  getResultFacetMetadata,
} from "@/lib/facetMatching";
import {
  getResultMirrors,
  normalizeMirrorTrackerType,
} from "@/lib/mirrorGrouping";
import { isTvResult, isVideoLikeResult } from "@/lib/releaseParser";
import type { JackettSearchResult } from "@/types/search";

export interface AvailableFacetOptions {
  availableYears: number[];
  hasFreeleech: boolean;
  hasVideoFacets: boolean;
  hasTvResults: boolean;
  availableSeasons: number[];
  availableAudio: string[];
  availableLanguages: string[];
  availableAudioFlags: string[];
  availableEditions: string[];
  availableReleaseGroups: string[];
  hasTrackerTypes: boolean;
}

export function collectAvailableFacets(
  visibleResults: readonly JackettSearchResult[]
): AvailableFacetOptions {
  const years = new Set<number>();
  const seasons = new Set<number>();
  const audioSet = new Set<string>();
  const languageSet = new Set<string>();
  const audioFlagSet = new Set<string>();
  const editionSet = new Set<string>();
  const groupCounts = new Map<string, { label: string; count: number }>();
  let freeleech = false;
  let videoLike = false;
  let tvLike = false;
  let trackerTypes = false;

  for (const r of visibleResults) {
    const y = getEffectiveResultYear(r);
    if (y !== null) years.add(y);
    const mirrors = getResultMirrors(r);
    if (!freeleech && mirrors.some((m) => m.DownloadVolumeFactor === 0)) {
      freeleech = true;
    }
    if (
      !trackerTypes &&
      mirrors.some((m) => normalizeMirrorTrackerType(m.TrackerType) !== null)
    ) {
      trackerTypes = true;
    }
    if (!videoLike && isVideoLikeResult(r)) {
      videoLike = true;
    }
    if (!tvLike && isTvResult(r)) {
      tvLike = true;
    }
    const meta = getResultFacetMetadata(r);
    if (meta.seasonNumber !== null) {
      seasons.add(meta.seasonNumber);
    }
    if (meta.audio) {
      audioSet.add(meta.audio);
    }
    for (const lang of meta.languages) {
      languageSet.add(lang);
    }
    for (const flag of meta.audioFlags) {
      audioFlagSet.add(flag);
    }
    for (const ed of meta.editions) {
      editionSet.add(ed);
    }
    if (meta.releaseGroup && meta.releaseGroupLower) {
      const existing = groupCounts.get(meta.releaseGroupLower);
      if (existing) {
        existing.count += 1;
      } else {
        groupCounts.set(meta.releaseGroupLower, {
          label: meta.releaseGroup,
          count: 1,
        });
      }
    }
  }

  const sortedGroups = Array.from(groupCounts.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 30)
    .map((entry) => entry.label);

  return {
    availableYears: Array.from(years).sort((a, b) => b - a),
    hasFreeleech: freeleech,
    hasVideoFacets: videoLike,
    hasTvResults: tvLike,
    availableSeasons: Array.from(seasons).sort((a, b) => a - b),
    availableAudio: AUDIO_FACET_OPTIONS.filter((opt) => audioSet.has(opt)),
    availableLanguages: LANGUAGE_FACET_OPTIONS.filter((opt) =>
      languageSet.has(opt)
    ),
    availableAudioFlags: AUDIO_FLAG_FACET_OPTIONS.filter((opt) =>
      audioFlagSet.has(opt)
    ),
    availableEditions: EDITION_FACET_OPTIONS.filter((opt) =>
      editionSet.has(opt)
    ),
    availableReleaseGroups: sortedGroups,
    hasTrackerTypes: trackerTypes,
  };
}
