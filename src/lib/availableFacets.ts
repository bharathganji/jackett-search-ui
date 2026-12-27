import {
  AUDIO_FACET_OPTIONS,
  AUDIO_FLAG_FACET_OPTIONS,
  BOOK_FORMAT_FACET_OPTIONS,
  EDITION_FACET_OPTIONS,
  LANGUAGE_FACET_OPTIONS,
  MUSIC_FORMAT_FACET_OPTIONS,
  MUSIC_MEDIA_FACET_OPTIONS,
} from "@/lib/facetCounts";
import {
  getEffectiveResultYear,
  getResultFacetMetadata,
} from "@/lib/facetMatching";
import {
  getResultMirrors,
  normalizeMirrorTrackerType,
} from "@/lib/mirrorGrouping";
import {
  isAudioResult,
  isBookResult,
  isTvResult,
  isVideoLikeResult,
} from "@/lib/releaseParser";
import type { JackettSearchResult } from "@/types/search";

export interface AvailableFacetOptions {
  availableYears: number[];
  hasFreeleech: boolean;
  hasVideoFacets: boolean;
  hasTvResults: boolean;
  hasAudioResults: boolean;
  hasBookResults: boolean;
  availableSeasons: number[];
  availableAudio: string[];
  availableLanguages: string[];
  availableAudioFlags: string[];
  availableEditions: string[];
  availableReleaseGroups: string[];
  availableMusicFormats: string[];
  availableMusicMedia: string[];
  availableBookFormats: string[];
  availableGenres: string[];
  availableTags: string[];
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
  const musicFormatSet = new Set<string>();
  const musicMediaSet = new Set<string>();
  const bookFormatSet = new Set<string>();
  const groupCounts = new Map<string, { label: string; count: number }>();
  const genreCounts = new Map<string, { label: string; count: number }>();
  const tagCounts = new Map<string, { label: string; count: number }>();
  let freeleech = false;
  let videoLike = false;
  let tvLike = false;
  let audioLike = false;
  let bookLike = false;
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
    const isAudio = isAudioResult(r);
    const isBook = isBookResult(r);
    if (isAudio) audioLike = true;
    if (isBook) bookLike = true;
    if (!videoLike && !isAudio && !isBook && isVideoLikeResult(r)) {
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
    if (isAudio && meta.musicFormat) musicFormatSet.add(meta.musicFormat);
    if (isAudio && meta.musicMedia) musicMediaSet.add(meta.musicMedia);
    if (isBook && meta.bookFormat) bookFormatSet.add(meta.bookFormat);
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
    for (const g of meta.genres) {
      const k = g.toLowerCase();
      const ex = genreCounts.get(k);
      if (ex) ex.count += 1;
      else genreCounts.set(k, { label: g, count: 1 });
    }
    for (const t of meta.tags) {
      const k = t.toLowerCase();
      const ex = tagCounts.get(k);
      if (ex) ex.count += 1;
      else tagCounts.set(k, { label: t, count: 1 });
    }
  }

  const sortRanked = (map: Map<string, { label: string; count: number }>) =>
    Array.from(map.values())
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, 30)
      .map((entry) => entry.label);

  return {
    availableYears: Array.from(years).sort((a, b) => b - a),
    hasFreeleech: freeleech,
    hasVideoFacets: videoLike,
    hasTvResults: tvLike,
    hasAudioResults: audioLike,
    hasBookResults: bookLike,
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
    availableReleaseGroups: sortRanked(groupCounts),
    availableMusicFormats: MUSIC_FORMAT_FACET_OPTIONS.filter((opt) =>
      musicFormatSet.has(opt)
    ),
    availableMusicMedia: MUSIC_MEDIA_FACET_OPTIONS.filter((opt) =>
      musicMediaSet.has(opt)
    ),
    availableBookFormats: BOOK_FORMAT_FACET_OPTIONS.filter((opt) =>
      bookFormatSet.has(opt)
    ),
    availableGenres: sortRanked(genreCounts),
    availableTags: sortRanked(tagCounts),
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
  const availableMusicFormats = stabilizeArray(
    prev.availableMusicFormats,
    next.availableMusicFormats
  );
  const availableMusicMedia = stabilizeArray(
    prev.availableMusicMedia,
    next.availableMusicMedia
  );
  const availableBookFormats = stabilizeArray(
    prev.availableBookFormats,
    next.availableBookFormats
  );
  const availableGenres = stabilizeArray(
    prev.availableGenres,
    next.availableGenres
  );
  const availableTags = stabilizeArray(prev.availableTags, next.availableTags);

  if (
    availableYears === prev.availableYears &&
    next.hasFreeleech === prev.hasFreeleech &&
    next.hasVideoFacets === prev.hasVideoFacets &&
    next.hasTvResults === prev.hasTvResults &&
    next.hasAudioResults === prev.hasAudioResults &&
    next.hasBookResults === prev.hasBookResults &&
    availableSeasons === prev.availableSeasons &&
    availableAudio === prev.availableAudio &&
    availableLanguages === prev.availableLanguages &&
    availableAudioFlags === prev.availableAudioFlags &&
    availableEditions === prev.availableEditions &&
    availableReleaseGroups === prev.availableReleaseGroups &&
    availableMusicFormats === prev.availableMusicFormats &&
    availableMusicMedia === prev.availableMusicMedia &&
    availableBookFormats === prev.availableBookFormats &&
    availableGenres === prev.availableGenres &&
    availableTags === prev.availableTags &&
    next.hasTrackerTypes === prev.hasTrackerTypes
  ) {
    return prev;
  }

  return {
    availableYears,
    hasFreeleech: next.hasFreeleech,
    hasVideoFacets: next.hasVideoFacets,
    hasTvResults: next.hasTvResults,
    hasAudioResults: next.hasAudioResults,
    hasBookResults: next.hasBookResults,
    availableSeasons,
    availableAudio,
    availableLanguages,
    availableAudioFlags,
    availableEditions,
    availableReleaseGroups,
    availableMusicFormats,
    availableMusicMedia,
    availableBookFormats,
    availableGenres,
    availableTags,
    hasTrackerTypes: next.hasTrackerTypes,
  };
}
