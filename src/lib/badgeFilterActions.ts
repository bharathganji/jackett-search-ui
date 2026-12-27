import type { StructuredFacetFilters } from "@/types/search";

import {
  RELEASE_AUDIO_FLAG_OPTIONS,
  RELEASE_AUDIO_OPTIONS,
  RELEASE_CODEC_OPTIONS,
  RELEASE_EDITION_OPTIONS,
  RELEASE_HDR_OPTIONS,
  RELEASE_LANGUAGE_OPTIONS,
  RELEASE_QUALITY_OPTIONS,
  RELEASE_SOURCE_OPTIONS,
} from "./releaseParser";

const QUALITY_SET = new Set<string>(RELEASE_QUALITY_OPTIONS);
const CODEC_SET = new Set<string>(RELEASE_CODEC_OPTIONS);
const SOURCE_SET = new Set<string>(RELEASE_SOURCE_OPTIONS);
const HDR_SET = new Set<string>(RELEASE_HDR_OPTIONS);
const AUDIO_SET = new Set<string>(RELEASE_AUDIO_OPTIONS);
const LANGUAGE_SET = new Set<string>(RELEASE_LANGUAGE_OPTIONS);
const AUDIO_FLAG_SET = new Set<string>(RELEASE_AUDIO_FLAG_OPTIONS);
const EDITION_SET = new Set<string>(RELEASE_EDITION_OPTIONS);

/**
 * Toggles a `-term` negative exclusion token inside a filter query string.
 */
export function toggleExclusionTerm(
  currentFilter: string,
  term: string
): string {
  const cleaned = term.trim().replace(/\s+/g, "");
  if (!cleaned) return currentFilter;
  const lower = cleaned.toLowerCase();
  const tokens = currentFilter.trim().split(/\s+/).filter(Boolean);

  const existingIdx = tokens.findIndex(
    (tok) => tok.startsWith("-") && tok.slice(1).toLowerCase() === lower
  );

  if (existingIdx !== -1) {
    tokens.splice(existingIdx, 1);
    return tokens.join(" ");
  }

  tokens.push(`-${cleaned}`);
  return tokens.join(" ");
}

/**
 * Toggles inclusion of a parsed release badge in the appropriate structured facet field.
 * Returns null if the badge does not map to a structured facet (caller may fall back to text filter).
 */
export function toggleBadgeInFacets(
  prev: StructuredFacetFilters,
  badge: string
): StructuredFacetFilters | null {
  const toggleList = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  if (QUALITY_SET.has(badge)) {
    return { ...prev, qualities: toggleList(prev.qualities, badge) };
  }
  if (CODEC_SET.has(badge)) {
    return { ...prev, codecs: toggleList(prev.codecs, badge) };
  }
  if (SOURCE_SET.has(badge)) {
    return { ...prev, sources: toggleList(prev.sources, badge) };
  }
  if (HDR_SET.has(badge)) {
    return { ...prev, hdr: toggleList(prev.hdr, badge) };
  }
  if (AUDIO_SET.has(badge)) {
    return { ...prev, audio: toggleList(prev.audio, badge) };
  }
  if (LANGUAGE_SET.has(badge)) {
    return { ...prev, languages: toggleList(prev.languages ?? [], badge) };
  }
  if (AUDIO_FLAG_SET.has(badge)) {
    return { ...prev, audioFlags: toggleList(prev.audioFlags ?? [], badge) };
  }
  if (EDITION_SET.has(badge)) {
    return { ...prev, editions: toggleList(prev.editions ?? [], badge) };
  }

  const seasonMatch = badge.match(/^S(\d{1,2})/i);
  if (seasonMatch?.[1]) {
    const seasonNum = Number(seasonMatch[1]);
    if (Number.isInteger(seasonNum) && seasonNum >= 0) {
      const seasons = prev.seasons.includes(seasonNum)
        ? prev.seasons.filter((s) => s !== seasonNum)
        : [...prev.seasons, seasonNum];
      return { ...prev, seasons };
    }
  }

  return null;
}

/**
 * Toggles inclusion of a parsed release group in `facets.releaseGroups`.
 */
export function toggleReleaseGroupInFacets(
  prev: StructuredFacetFilters,
  group: string
): StructuredFacetFilters {
  return toggleCaseInsensitiveFacet(prev, "releaseGroups", group);
}

function toggleCaseInsensitiveFacet(
  prev: StructuredFacetFilters,
  field: "releaseGroups" | "genres" | "tags",
  value: string
): StructuredFacetFilters {
  const normalized = value.trim();
  if (!normalized) return prev;
  const lower = normalized.toLowerCase();
  const list = prev[field] ?? [];
  const exists = list.some((item) => item.toLowerCase() === lower);
  const next = exists
    ? list.filter((item) => item.toLowerCase() !== lower)
    : [...list, normalized];
  return { ...prev, [field]: next };
}

export function toggleGenreInFacets(
  prev: StructuredFacetFilters,
  genre: string
): StructuredFacetFilters {
  return toggleCaseInsensitiveFacet(prev, "genres", genre);
}

export function toggleTagInFacets(
  prev: StructuredFacetFilters,
  tag: string
): StructuredFacetFilters {
  return toggleCaseInsensitiveFacet(prev, "tags", tag);
}
