import type {
  JackettSearchResult,
  PublishAgePreset,
  SizePreset,
  StructuredFacetFilters,
  TrackerTypeFilter,
  TvPackMode,
} from "@/types/search";

import {
  type CachedFacetMetadata,
  type FacetMatchContext,
  RELEASE_FACET_DIMENSIONS,
  type ReleaseFacetDimensionId,
  getResultFacetMetadata,
  isResultInClient,
  matchesHardReleaseConstraints,
  matchesPublishAge,
  prepareFacetFilters,
} from "./facetMatching";
import {
  getResultMirrors,
  normalizeMirrorTrackerType,
  promoteMatchingMirror,
} from "./mirrorGrouping";
import {
  RELEASE_AUDIO_FLAG_OPTIONS,
  RELEASE_AUDIO_OPTIONS,
  RELEASE_BOOK_FORMAT_OPTIONS,
  RELEASE_CODEC_OPTIONS,
  RELEASE_EDITION_OPTIONS,
  RELEASE_HDR_OPTIONS,
  RELEASE_LANGUAGE_OPTIONS,
  RELEASE_MUSIC_FORMAT_OPTIONS,
  RELEASE_MUSIC_MEDIA_OPTIONS,
  RELEASE_QUALITY_OPTIONS,
  RELEASE_SOURCE_OPTIONS,
} from "./releaseParser";

export const QUALITY_FACET_OPTIONS = RELEASE_QUALITY_OPTIONS;
export const CODEC_FACET_OPTIONS = RELEASE_CODEC_OPTIONS;
export const SOURCE_FACET_OPTIONS = RELEASE_SOURCE_OPTIONS;
export const HDR_FACET_OPTIONS = RELEASE_HDR_OPTIONS;
export const AUDIO_FACET_OPTIONS = RELEASE_AUDIO_OPTIONS;
export const LANGUAGE_FACET_OPTIONS = RELEASE_LANGUAGE_OPTIONS;
export const AUDIO_FLAG_FACET_OPTIONS = RELEASE_AUDIO_FLAG_OPTIONS;
export const EDITION_FACET_OPTIONS = RELEASE_EDITION_OPTIONS;
export const MUSIC_FORMAT_FACET_OPTIONS = RELEASE_MUSIC_FORMAT_OPTIONS;
export const MUSIC_MEDIA_FACET_OPTIONS = RELEASE_MUSIC_MEDIA_OPTIONS;
export const BOOK_FORMAT_FACET_OPTIONS = RELEASE_BOOK_FORMAT_OPTIONS;
const MIN_SEEDER_FACET_OPTIONS = [5, 20, 50] as const;
export const PUBLISH_AGE_FACET_OPTIONS: readonly PublishAgePreset[] = [
  "24h",
  "7d",
  "30d",
  "1y",
];
export const TRACKER_TYPE_FACET_OPTIONS: readonly TrackerTypeFilter[] = [
  "public",
  "private",
];
export const TV_PACK_MODE_OPTIONS: readonly TvPackMode[] = ["pack", "episode"];

export interface FacetMatchCounts {
  hideDead: number;
  hideInClient: number;
  minSeeders: Record<number, number>;
  sizePreset: Record<SizePreset, number>;
  qualities: Record<string, number>;
  codecs: Record<string, number>;
  sources: Record<string, number>;
  hdr: Record<string, number>;
  freeleech: number;
  seasons: Record<number, number>;
  tvMode: Record<TvPackMode, number>;
  audio: Record<string, number>;
  languages: Record<string, number>;
  audioFlags: Record<string, number>;
  editions: Record<string, number>;
  releaseGroups: Record<string, number>;
  musicFormats: Record<string, number>;
  musicMedia: Record<string, number>;
  bookFormats: Record<string, number>;
  genres: Record<string, number>;
  tags: Record<string, number>;
  publishAge: Record<PublishAgePreset, number>;
  trackerType: Record<TrackerTypeFilter, number>;
}

function incrementReleaseDimension(
  dimId: ReleaseFacetDimensionId,
  counts: FacetMatchCounts,
  meta: CachedFacetMetadata,
  nowMs: number,
  inClient: boolean
): void {
  switch (dimId) {
    case "sizePreset":
      counts.sizePreset[meta.sizePreset]++;
      break;
    case "qualities":
      for (const q of QUALITY_FACET_OPTIONS) {
        if (meta.qualities.has(q)) counts.qualities[q]!++;
      }
      break;
    case "codecs":
      for (const c of CODEC_FACET_OPTIONS) {
        if (meta.codecs.has(c)) counts.codecs[c]!++;
      }
      break;
    case "sources":
      if (meta.source && counts.sources[meta.source] !== undefined) {
        counts.sources[meta.source]!++;
      }
      break;
    case "hdr":
      for (const h of HDR_FACET_OPTIONS) {
        if (meta.hdr.includes(h)) counts.hdr[h]!++;
      }
      break;
    case "seasons":
      if (meta.seasonNumber !== null) {
        counts.seasons[meta.seasonNumber] =
          (counts.seasons[meta.seasonNumber] ?? 0) + 1;
      }
      break;
    case "episodes":
      break;
    case "tvMode":
      if (meta.isSeasonPack) counts.tvMode.pack++;
      if (meta.isEpisode) counts.tvMode.episode++;
      break;
    case "audio":
      if (meta.audio && counts.audio[meta.audio] !== undefined) {
        counts.audio[meta.audio]!++;
      }
      break;
    case "languages":
      for (const lang of LANGUAGE_FACET_OPTIONS) {
        if (meta.languages.includes(lang)) counts.languages[lang]!++;
      }
      break;
    case "audioFlags":
      for (const flag of AUDIO_FLAG_FACET_OPTIONS) {
        if (meta.audioFlags.includes(flag)) counts.audioFlags[flag]!++;
      }
      break;
    case "editions":
      for (const ed of EDITION_FACET_OPTIONS) {
        if (meta.editions.includes(ed)) counts.editions[ed]!++;
      }
      break;
    case "releaseGroups":
      if (meta.releaseGroupLower) {
        counts.releaseGroups[meta.releaseGroupLower] =
          (counts.releaseGroups[meta.releaseGroupLower] ?? 0) + 1;
      }
      break;
    case "musicFormats":
      if (
        meta.musicFormat &&
        counts.musicFormats[meta.musicFormat] !== undefined
      ) {
        counts.musicFormats[meta.musicFormat]!++;
      }
      break;
    case "musicMedia":
      if (meta.musicMedia && counts.musicMedia[meta.musicMedia] !== undefined) {
        counts.musicMedia[meta.musicMedia]!++;
      }
      break;
    case "bookFormats":
      if (
        meta.bookFormat &&
        counts.bookFormats[meta.bookFormat] !== undefined
      ) {
        counts.bookFormats[meta.bookFormat]!++;
      }
      break;
    case "genres":
      for (const g of meta.genresLower) {
        counts.genres[g] = (counts.genres[g] ?? 0) + 1;
      }
      break;
    case "tags":
      for (const t of meta.tagsLower) {
        counts.tags[t] = (counts.tags[t] ?? 0) + 1;
      }
      break;
    case "publishAge":
      for (const preset of PUBLISH_AGE_FACET_OPTIONS) {
        if (matchesPublishAge(meta.publishTimestamp, preset, nowMs)) {
          counts.publishAge[preset]++;
        }
      }
      break;
    case "hideInClient":
      if (!inClient) counts.hideInClient++;
      break;
  }
}

/**
 * Single-pass cross-filtered live facet counter over `baseForFacets`.
 * Shares the release-level dimension registry from `facetMatching.ts` so
 * filtering and live counts stay in lockstep, and evaluates mirror-level
 * facets conjunctively across all mirrors of a group.
 */
export function computeFacetCounts(
  baseForFacets: JackettSearchResult[],
  facets: StructuredFacetFilters,
  selectedIndexerFilters: readonly string[],
  nowMs: number = Date.now(),
  context?: FacetMatchContext
): FacetMatchCounts {
  const minSeeders: Record<number, number> = {};
  for (const preset of MIN_SEEDER_FACET_OPTIONS) minSeeders[preset] = 0;
  const qualities: Record<string, number> = {};
  for (const q of QUALITY_FACET_OPTIONS) qualities[q] = 0;
  const codecs: Record<string, number> = {};
  for (const c of CODEC_FACET_OPTIONS) codecs[c] = 0;
  const sources: Record<string, number> = {};
  for (const s of SOURCE_FACET_OPTIONS) sources[s] = 0;
  const hdr: Record<string, number> = {};
  for (const h of HDR_FACET_OPTIONS) hdr[h] = 0;
  const audio: Record<string, number> = {};
  for (const a of AUDIO_FACET_OPTIONS) audio[a] = 0;
  const languages: Record<string, number> = {};
  for (const l of LANGUAGE_FACET_OPTIONS) languages[l] = 0;
  const audioFlags: Record<string, number> = {};
  for (const f of AUDIO_FLAG_FACET_OPTIONS) audioFlags[f] = 0;
  const editions: Record<string, number> = {};
  for (const e of EDITION_FACET_OPTIONS) editions[e] = 0;
  const musicFormats: Record<string, number> = {};
  for (const m of MUSIC_FORMAT_FACET_OPTIONS) musicFormats[m] = 0;
  const musicMedia: Record<string, number> = {};
  for (const m of MUSIC_MEDIA_FACET_OPTIONS) musicMedia[m] = 0;
  const bookFormats: Record<string, number> = {};
  for (const b of BOOK_FORMAT_FACET_OPTIONS) bookFormats[b] = 0;

  const counts: FacetMatchCounts = {
    hideDead: 0,
    hideInClient: 0,
    minSeeders,
    sizePreset: { lt2: 0, "2to10": 0, gt10: 0 },
    qualities,
    codecs,
    sources,
    hdr,
    freeleech: 0,
    seasons: {},
    tvMode: { pack: 0, episode: 0 },
    audio,
    languages,
    audioFlags,
    editions,
    releaseGroups: {},
    musicFormats,
    musicMedia,
    bookFormats,
    genres: {},
    tags: {},
    publishAge: { "24h": 0, "7d": 0, "30d": 0, "1y": 0 },
    trackerType: { public: 0, private: 0 },
  };

  const prepared = prepareFacetFilters(facets, context);
  const activeReleaseDims = RELEASE_FACET_DIMENSIONS.filter((dim) =>
    dim.isActive(prepared)
  );
  const indexerSet =
    selectedIndexerFilters.length > 0 ? new Set(selectedIndexerFilters) : null;
  const checkHideDead = facets.hideDead;
  const minSeedersFilter = facets.minSeeders;
  const sizePresetFilter = facets.sizePreset;
  const freeleechFilter = facets.freeleechOnly;
  const trackerTypeFilter = facets.trackerType ?? null;
  const hasMirrorFacetFilter =
    freeleechFilter ||
    checkHideDead ||
    minSeedersFilter !== null ||
    trackerTypeFilter !== null;
  const mirrorExtra = hasMirrorFacetFilter
    ? {
        hideDead: checkHideDead,
        minSeeders: minSeedersFilter,
        trackerType: trackerTypeFilter,
      }
    : undefined;

  for (let i = 0; i < baseForFacets.length; i++) {
    const item = baseForFacets[i];
    if (!item) continue;

    const promotedForActive = hasMirrorFacetFilter
      ? promoteMatchingMirror(
          item,
          indexerSet ?? selectedIndexerFilters,
          freeleechFilter,
          mirrorExtra
        )
      : item;
    const meta = getResultFacetMetadata(promotedForActive ?? item);

    if (!matchesHardReleaseConstraints(meta, prepared)) continue;

    const inClient = isResultInClient(item, context);

    let relFailCount = 0;
    let relSoleFailDim: ReleaseFacetDimensionId | null = null;

    for (let d = 0; d < activeReleaseDims.length; d++) {
      const dim = activeReleaseDims[d]!;
      if (!dim.matches(meta, prepared, nowMs, inClient)) {
        relFailCount++;
        relSoleFailDim = dim.id;
        if (relFailCount >= 2) break;
      }
    }

    if (relFailCount >= 2) continue;

    const mirrors = getResultMirrors(item);
    let hasFullMirrorMatch = false;
    let canHideDead = false;
    let maxSeedersForMinSeeders = -1;
    let canFreeleech = false;
    let canPublic = false;
    let canPrivate = false;

    for (let mIdx = 0; mIdx < mirrors.length; mIdx++) {
      const m = mirrors[mIdx];
      if (!m) continue;
      if (indexerSet && !indexerSet.has(m.IndexerId)) continue;

      const mSeeders = Number(m.Seeders) || 0;
      const mAlive = mSeeders > 0;
      const mFreeleech = m.DownloadVolumeFactor === 0;
      const mTrackerType = normalizeMirrorTrackerType(m.TrackerType);

      const failFl = freeleechFilter && !mFreeleech;
      const failDead = checkHideDead && !mAlive;
      const failMinS = minSeedersFilter !== null && mSeeders < minSeedersFilter;
      const failTT =
        trackerTypeFilter !== null && mTrackerType !== trackerTypeFilter;

      if (!failFl && !failDead && !failMinS && !failTT) {
        hasFullMirrorMatch = true;
      }

      if (relFailCount === 0) {
        const mMeta =
          m === (promotedForActive ?? item) ? meta : getResultFacetMetadata(m);
        const mirrorSizeOk =
          (sizePresetFilter === null ||
            mMeta.sizePreset === sizePresetFilter) &&
          (prepared.minBytes === null || mMeta.bytes >= prepared.minBytes) &&
          (prepared.maxBytes === null || mMeta.bytes <= prepared.maxBytes);
        if (mirrorSizeOk) {
          if (mAlive && !failFl && !failMinS && !failTT) {
            canHideDead = true;
          }
          if (
            !failFl &&
            !failDead &&
            !failTT &&
            mSeeders > maxSeedersForMinSeeders
          ) {
            maxSeedersForMinSeeders = mSeeders;
          }
          if (mFreeleech && !failDead && !failMinS && !failTT) {
            canFreeleech = true;
          }
          if (!failFl && !failDead && !failMinS) {
            if (mTrackerType === "public") canPublic = true;
            else if (mTrackerType === "private") canPrivate = true;
          }
        }
      }
    }

    if (relFailCount === 0) {
      if (canHideDead) counts.hideDead++;
      if (maxSeedersForMinSeeders >= 0) {
        for (const preset of MIN_SEEDER_FACET_OPTIONS) {
          if (maxSeedersForMinSeeders >= preset) counts.minSeeders[preset]!++;
        }
      }
      if (canFreeleech) counts.freeleech++;
      if (canPublic) counts.trackerType.public++;
      if (canPrivate) counts.trackerType.private++;

      if (!hasFullMirrorMatch) continue;

      for (let d = 0; d < RELEASE_FACET_DIMENSIONS.length; d++) {
        incrementReleaseDimension(
          RELEASE_FACET_DIMENSIONS[d]!.id,
          counts,
          meta,
          nowMs,
          inClient
        );
      }
    } else if (
      hasFullMirrorMatch &&
      relSoleFailDim &&
      relSoleFailDim !== "hideInClient"
    ) {
      incrementReleaseDimension(relSoleFailDim, counts, meta, nowMs, inClient);
    }
  }

  return counts;
}
