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

function stabilizeArray<T>(prev: T[], next: T[]): T[] {
  if (prev.length !== next.length) return next;
  for (let i = 0; i < prev.length; i++) {
    if (prev[i] !== next[i]) return next;
  }
  return prev;
}

export function stabilizeAvailableFacets(
  prev: AvailableFacetOptions | null,
  next: AvailableFacetOptions
): AvailableFacetOptions {
  if (!prev) return next;

  const availableYears = stabilizeArray(
    prev.availableYears,
    next.availableYears
  );
  const availableSeasons = stabilizeArray(
    prev.availableSeasons,
    next.availableSeasons
  );
  const availableAudio = stabilizeArray(
    prev.availableAudio,
    next.availableAudio
  );
  const availableLanguages = stabilizeArray(
    prev.availableLanguages,
    next.availableLanguages
  );
  const availableAudioFlags = stabilizeArray(
    prev.availableAudioFlags,
    next.availableAudioFlags
  );
  const availableEditions = stabilizeArray(
    prev.availableEditions,
    next.availableEditions
  );
  const availableReleaseGroups = stabilizeArray(
    prev.availableReleaseGroups,
    next.availableReleaseGroups
  );

  if (
    availableYears === prev.availableYears &&
    next.hasFreeleech === prev.hasFreeleech &&
    next.hasVideoFacets === prev.hasVideoFacets &&
    next.hasTvResults === prev.hasTvResults &&
    availableSeasons === prev.availableSeasons &&
    availableAudio === prev.availableAudio &&
    availableLanguages === prev.availableLanguages &&
    availableAudioFlags === prev.availableAudioFlags &&
    availableEditions === prev.availableEditions &&
    availableReleaseGroups === prev.availableReleaseGroups &&
    next.hasTrackerTypes === prev.hasTrackerTypes
  ) {
    return prev;
  }

  return {
    availableYears,
    hasFreeleech: next.hasFreeleech,
    hasVideoFacets: next.hasVideoFacets,
    hasTvResults: next.hasTvResults,
    availableSeasons,
    availableAudio,
    availableLanguages,
    availableAudioFlags,
    availableEditions,
    availableReleaseGroups,
    hasTrackerTypes: next.hasTrackerTypes,
  };
}
