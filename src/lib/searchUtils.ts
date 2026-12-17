import Fuse from "fuse.js";

import type {
  JackettSearchResult,
  StructuredFacetFilters,
} from "../types/search";

export {
  filterValidSearchResults,
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getResultKey,
  getRowId,
  isValidSearchResult,
  normalizeSearchResult,
} from "./resultNormalizer";

// Pre-compile static patterns
const sePattern = /s\d{1,2}e\d{1,2}/i;
const yearPattern = /\b(19|20)\d{2}\b/;

/**
 * Escapes special characters in a string for use in a regular expression
 */
function escapeRegExp(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); // $& means the whole matched string
}

type ProcessedTerm = {
  original: string;
  lower: string;
  regex: RegExp;
  hasSePattern: boolean;
  hasYearPattern: boolean;
};

interface NormalizedResultFields {
  titleLower: string;
  detailsLower: string;
  indexerLower: string;
  yearLower: string | null;
}

const normalizedFieldsCache = new WeakMap<
  JackettSearchResult,
  NormalizedResultFields
>();

function getNormalizedFields(
  result: JackettSearchResult
): NormalizedResultFields {
  const cached = normalizedFieldsCache.get(result);
  if (cached) {
    return cached;
  }

  const fields: NormalizedResultFields = {
    titleLower: result.Title.toLowerCase(),
    detailsLower: (result.Details || "").toLowerCase(),
    indexerLower: (result.IndexerId || "").toLowerCase(),
    yearLower: result.Year != null ? String(result.Year).toLowerCase() : null,
  };

  normalizedFieldsCache.set(result, fields);
  return fields;
}

/**
 * Calculates a relevance boost for media-specific patterns (Season/Episode)
 */
function getPatternBoost(titleLower: string, term: ProcessedTerm): number {
  if (term.hasSePattern && titleLower.includes(term.lower)) return 0.5;
  if (term.hasYearPattern && titleLower.includes(term.lower)) return 0.3;

  return 0;
}

/**
 * Core relevance scoring logic
 */
function calculateRelevance(
  result: JackettSearchResult,
  terms: ProcessedTerm[],
  fuseScore: number = 1
): number {
  const { titleLower, detailsLower, indexerLower, yearLower } =
    getNormalizedFields(result);
  let bonus = 0;

  // 1. Exact phrase start bonus
  const firstTerm = terms[0];
  if (firstTerm && titleLower.startsWith(firstTerm.lower)) {
    bonus += 0.4;
  }

  // 2. Term-specific boosts across searchable fields
  for (let i = 0; i < terms.length; i++) {
    const term = terms[i];
    if (!term) continue;

    // Exact match in word boundaries (Title first priority)
    if (term.regex.test(result.Title)) bonus += 0.2;

    // Exact match in Year
    if (yearLower !== null && yearLower === term.lower) {
      bonus += 0.15;
    }

    // Exact match in Details
    if (detailsLower.includes(term.lower)) bonus += 0.1;

    // Exact match in IndexerId
    if (indexerLower.includes(term.lower)) bonus += 0.08;

    // Pattern specific boosts (Seasons, Years) - applied to Title
    bonus += getPatternBoost(titleLower, term);
  }

  // 3. Health bonus (Seeds) - capped to avoid popularity overriding relevance
  const healthBonus = Math.min(0.2, (result.Seeders || 0) / 2000);

  // Combine: (Fuzzy Base) + (Pattern/Exact Bonuses) + (Health)
  // Fuse score is 0 (best) to 1 (worst)
  return 1 - fuseScore + bonus + healthBonus;
}

// Incremental Fuse index and delta-scoring caches
let lastFuseSnapshot: JackettSearchResult[] = [];
let lastFuseInstance: Fuse<JackettSearchResult> | null = null;
let fuseBuildCount = 0;

let lastSearchFilter: string | null = null;
let lastSearchTerms: ProcessedTerm[] = [];
let lastScoredMatches: JackettSearchResult[] = [];
let lastUsedFallback = false;

let lastEmptyFilterSnapshot: JackettSearchResult[] = [];
let lastEmptyFilterScoring: string | null = null;
let lastEmptyFilterTerms: ProcessedTerm[] = [];
let lastEmptyFilterScored: JackettSearchResult[] = [];

const FUSE_OPTIONS = {
  keys: ["Title", "Year", "Details", "IndexerId"],
  threshold: 0.4,
  includeScore: true,
  useExtendedSearch: true,
};

function compileTerms(query: string): ProcessedTerm[] {
  const rawTerms = query.split(/\s+/).filter((t) => t.length > 1);
  return rawTerms.map((t) => ({
    original: t,
    lower: t.toLowerCase(),
    regex: new RegExp(`\\b${escapeRegExp(t)}\\b`, "i"),
    hasSePattern: sePattern.test(t),
    hasYearPattern: yearPattern.test(t),
  }));
}

function scoreFallbackItems(
  items: JackettSearchResult[],
  terms: ProcessedTerm[]
): JackettSearchResult[] {
  const matched: JackettSearchResult[] = [];
  for (let i = 0; i < items.length; i++) {
    const r = items[i];
    if (!r) continue;
    const { titleLower, detailsLower, indexerLower, yearLower } =
      getNormalizedFields(r);

    let matchedCount = 0;
    for (let j = 0; j < terms.length; j++) {
      const t = terms[j];
      if (!t) continue;
      if (
        titleLower.includes(t.lower) ||
        (yearLower !== null && yearLower === t.lower) ||
        detailsLower.includes(t.lower) ||
        indexerLower.includes(t.lower)
      ) {
        matchedCount++;
      }
    }

    const score = terms.length > 0 ? matchedCount / terms.length : 0;
    const relevance = score > 0 ? calculateRelevance(r, terms, 1 - score) : 0;
    if (relevance > 0.1) {
      matched.push({
        ...r,
        Relevance: relevance,
      });
    }
  }
  return matched;
}

function isAppendOnlyExtension(
  prev: JackettSearchResult[],
  next: JackettSearchResult[]
): boolean {
  if (prev.length === 0 || next.length < prev.length) {
    return false;
  }
  for (let i = 0; i < prev.length; i++) {
    if (prev[i] !== next[i]) {
      return false;
    }
  }
  return true;
}

/**
 * Resets the internal Fuse cache (useful for deterministic testing).
 */
export function resetFuseCache(): void {
  lastFuseSnapshot = [];
  lastFuseInstance = null;
  fuseBuildCount = 0;
  lastSearchFilter = null;
  lastSearchTerms = [];
  lastScoredMatches = [];
  lastUsedFallback = false;
  lastEmptyFilterSnapshot = [];
  lastEmptyFilterScoring = null;
  lastEmptyFilterTerms = [];
  lastEmptyFilterScored = [];
}

/**
 * Returns the number of full Fuse rebuilds since last reset (for regression testing).
 */
export function getFuseBuildCount(): number {
  return fuseBuildCount;
}

export interface FuzzySearchOptions {
  skipSort?: boolean;
}

/**
 * Perform high-performance fuzzy search and relevance ranking.
 * When `filter` is non-empty, fuzzy filtering is executed and matching results are returned.
 * When `filter` is empty, NO results are filtered/dropped; if `scoringQuery` is provided,
 * relevance is calculated across all results without pruning.
 */
export function advancedFuzzySearch(
  results: JackettSearchResult[],
  filter: string,
  scoringQuery?: string,
  options?: FuzzySearchOptions
): JackettSearchResult[] {
  const cleanFilter = (filter || "").trim();
  const cleanScoring = (scoringQuery || "").trim();
  const skipSort = options?.skipSort === true;

  // 1. If no in-table filter is active, do NOT filter out any results!
  if (!cleanFilter) {
    if (
      lastEmptyFilterScoring === cleanScoring &&
      isAppendOnlyExtension(lastEmptyFilterSnapshot, results)
    ) {
      const start = lastEmptyFilterSnapshot.length;
      if (start < results.length) {
        const terms = lastEmptyFilterTerms;
        for (let i = start; i < results.length; i++) {
          const r = results[i];
          if (!r) continue;
          lastEmptyFilterSnapshot.push(r);
          lastEmptyFilterScored.push({
            ...r,
            Relevance: cleanScoring
              ? calculateRelevance(r, terms, 1)
              : Math.min(1, (Number(r.Seeders) || 0) / 1000),
          });
        }
      }
      return [...lastEmptyFilterScored];
    }

    const terms = cleanScoring ? compileTerms(cleanScoring) : [];
    const scored = results.map((r) => ({
      ...r,
      Relevance: cleanScoring
        ? calculateRelevance(r, terms, 1)
        : Math.min(1, (Number(r.Seeders) || 0) / 1000),
    }));

    lastEmptyFilterSnapshot = [...results];
    lastEmptyFilterScoring = cleanScoring;
    lastEmptyFilterTerms = terms;
    lastEmptyFilterScored = scored;
    return [...scored];
  }

  // 2. An explicit filter IS active -> filter results using Fuse.js
  const isAppendOnly =
    lastFuseInstance !== null &&
    isAppendOnlyExtension(lastFuseSnapshot, results);

  if (isAppendOnly && lastFuseInstance) {
    const start = lastFuseSnapshot.length;
    const newItems = results.slice(start);
    for (let i = 0; i < newItems.length; i++) {
      const item = newItems[i];
      if (item) {
        lastFuseInstance.add(item);
        lastFuseSnapshot.push(item);
      }
    }

    // Delta-only scoring when filter query is unchanged
    if (lastSearchFilter === cleanFilter) {
      if (newItems.length > 0) {
        const deltaFuse = new Fuse([...newItems], FUSE_OPTIONS);
        const deltaFuseResults = deltaFuse.search(cleanFilter);

        if (deltaFuseResults.length > 0) {
          const deltaScored = deltaFuseResults.map((fr) => ({
            ...fr.item,
            Relevance: calculateRelevance(fr.item, lastSearchTerms, fr.score),
          }));

          if (lastUsedFallback) {
            // Transition from fallback to Fuse matches: discard prior fallback matches
            lastUsedFallback = false;
            lastScoredMatches = deltaScored;
          } else {
            lastScoredMatches = [...lastScoredMatches, ...deltaScored];
          }
        } else if (lastUsedFallback) {
          const deltaFallback = scoreFallbackItems(newItems, lastSearchTerms);
          if (deltaFallback.length > 0) {
            lastScoredMatches = [...lastScoredMatches, ...deltaFallback];
          }
        }
      }

      return skipSort
        ? [...lastScoredMatches]
        : [...lastScoredMatches].sort(
            (a, b) => (b.Relevance || 0) - (a.Relevance || 0)
          );
    }

    // Filter changed on append-only dataset: reuse existing Fuse instance without rebuild
    const terms = compileTerms(cleanFilter);
    const fuseResults = lastFuseInstance.search(cleanFilter);
    lastSearchFilter = cleanFilter;
    lastSearchTerms = terms;

    if (fuseResults.length > 0) {
      lastUsedFallback = false;
      lastScoredMatches = fuseResults.map((fr) => ({
        ...fr.item,
        Relevance: calculateRelevance(fr.item, terms, fr.score),
      }));
    } else {
      lastUsedFallback = true;
      lastScoredMatches = scoreFallbackItems(results, terms);
    }

    return skipSort
      ? [...lastScoredMatches]
      : [...lastScoredMatches].sort(
          (a, b) => (b.Relevance || 0) - (a.Relevance || 0)
        );
  }

  // Full rebuild when results were replaced or shrunk (copy caller array so fuse.add never mutates it)
  const terms = compileTerms(cleanFilter);
  const fuse = new Fuse([...results], FUSE_OPTIONS);
  lastFuseInstance = fuse;
  lastFuseSnapshot = [...results];
  fuseBuildCount++;

  const fuseResults = fuse.search(cleanFilter);
  lastSearchFilter = cleanFilter;
  lastSearchTerms = terms;

  if (fuseResults.length > 0) {
    lastUsedFallback = false;
    lastScoredMatches = fuseResults.map((fr) => ({
      ...fr.item,
      Relevance: calculateRelevance(fr.item, terms, fr.score),
    }));
  } else {
    lastUsedFallback = true;
    lastScoredMatches = scoreFallbackItems(results, terms);
  }

  return skipSort
    ? [...lastScoredMatches]
    : [...lastScoredMatches].sort(
        (a, b) => (b.Relevance || 0) - (a.Relevance || 0)
      );
}

const NATURAL_COLLATOR = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

/**
 * Safe multi-type comparator for sorting search results.
 * Handles numeric fields (Seeders, Leechers, Size, Relevance, Year) and string fields.
 * Includes deterministic secondary tie-breaking on Seeders and Title.
 */
export function compareSearchResults(
  a: JackettSearchResult,
  b: JackettSearchResult,
  field: keyof JackettSearchResult,
  direction: "asc" | "desc" = "desc"
): number {
  let diff = 0;

  if (
    field === "Seeders" ||
    field === "Leechers" ||
    field === "Size" ||
    field === "Relevance" ||
    field === "Year" ||
    field === "Grabs"
  ) {
    const valA = Number(a[field]) || 0;
    const valB = Number(b[field]) || 0;
    diff = valA - valB;
  } else if (field === "PublishDate") {
    const tsA = a.PublishDate ? Date.parse(a.PublishDate) : 0;
    const tsB = b.PublishDate ? Date.parse(b.PublishDate) : 0;
    diff = (Number.isNaN(tsA) ? 0 : tsA) - (Number.isNaN(tsB) ? 0 : tsB);
  } else {
    const strA = String(a[field] ?? "");
    const strB = String(b[field] ?? "");
    diff = NATURAL_COLLATOR.compare(strA, strB);
  }

  let result = direction === "asc" ? diff : -diff;

  // Secondary tie-breaker: Seeders descending, then Title ascending
  if (result === 0 && field !== "Seeders") {
    result = (Number(b.Seeders) || 0) - (Number(a.Seeders) || 0);
  }
  if (result === 0 && field !== "Title") {
    result = String(a.Title ?? "").localeCompare(String(b.Title ?? ""));
  }

  return result;
}

/**
 * Utility: Pretty format file size
 */
export const convertSizeToGB = (size: number | string): string => {
  if (!size) return "N/A";
  const bytes = typeof size === "string" ? parseFloat(size) : size;
  if (isNaN(bytes)) return "N/A";

  if (bytes > 1024 * 1024 * 1024) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes > 1024 * 1024) return `${(bytes / 1024 ** 2).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(2)} KB`;
};

const BYTES_PER_GB = 1024 ** 3;

export function parseSizeBytes(size: number | string): number {
  if (typeof size === "number") {
    return Number.isFinite(size) && size >= 0 ? size : 0;
  }
  const parsed = parseFloat(size);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

const QUALITY_PATTERNS: Record<string, RegExp> = {
  "2160p": /(?:^|[\s._\-([/])(2160p|4k|uhd)(?:$|[\s._\-)\]/])/i,
  "1080p": /(?:^|[\s._\-([/])1080p(?:$|[\s._\-)\]/])/i,
  "720p": /(?:^|[\s._\-([/])720p(?:$|[\s._\-)\]/])/i,
};

const CODEC_PATTERNS: Record<string, RegExp> = {
  HEVC: /(?:^|[\s._\-([/])(hevc|x265|h\.?265)(?:$|[\s._\-)\]/])/i,
  x264: /(?:^|[\s._\-([/])(x264|h\.?264|avc)(?:$|[\s._\-)\]/])/i,
  REMUX: /(?:^|[\s._\-([/])(bd)?remux(?:$|[\s._\-)\]/])/i,
};

/**
 * Extracts release year from normalized result.Year or from Title as fallback
 */
export function getEffectiveResultYear(
  result: JackettSearchResult
): number | null {
  if (typeof result.Year === "number" && Number.isFinite(result.Year)) {
    return result.Year;
  }
  const match = result.Title.match(/\b((?:19|20)\d{2})\b/);
  if (match?.[1]) {
    const parsed = Number(match[1]);
    if (parsed >= 1900 && parsed <= 2099) {
      return parsed;
    }
  }
  return null;
}

/**
 * Evaluates structured facet filters against a single result.
 */
export function matchesStructuredFacets(
  result: JackettSearchResult,
  facets: StructuredFacetFilters
): boolean {
  const seeders = Number(result.Seeders) || 0;

  if (facets.hideDead && seeders <= 0) {
    return false;
  }

  if (facets.minSeeders !== null && seeders < facets.minSeeders) {
    return false;
  }

  if (facets.sizePreset !== null) {
    const bytes = parseSizeBytes(result.Size);
    if (facets.sizePreset === "lt2" && bytes >= 2 * BYTES_PER_GB) {
      return false;
    }
    if (
      facets.sizePreset === "2to10" &&
      (bytes < 2 * BYTES_PER_GB || bytes > 10 * BYTES_PER_GB)
    ) {
      return false;
    }
    if (facets.sizePreset === "gt10" && bytes <= 10 * BYTES_PER_GB) {
      return false;
    }
  }

  if (facets.qualities.length > 0) {
    const matchesAnyQuality = facets.qualities.some((q) => {
      const pattern = QUALITY_PATTERNS[q];
      return pattern ? pattern.test(result.Title) : false;
    });
    if (!matchesAnyQuality) {
      return false;
    }
  }

  if (facets.codecs.length > 0) {
    const matchesAnyCodec = facets.codecs.some((c) => {
      const pattern = CODEC_PATTERNS[c];
      return pattern ? pattern.test(result.Title) : false;
    });
    if (!matchesAnyCodec) {
      return false;
    }
  }

  if (facets.year !== null) {
    const resultYear = getEffectiveResultYear(result);
    if (resultYear !== facets.year) {
      return false;
    }
  }

  if (facets.freeleechOnly && result.DownloadVolumeFactor !== 0) {
    return false;
  }

  return true;
}

export function hasActiveFacetFilters(facets: StructuredFacetFilters): boolean {
  return (
    facets.hideDead ||
    facets.minSeeders !== null ||
    facets.sizePreset !== null ||
    facets.qualities.length > 0 ||
    facets.codecs.length > 0 ||
    facets.year !== null ||
    facets.freeleechOnly
  );
}

/**
 * Formats an ISO PublishDate timestamp into a compact relative age string.
 */
export function formatRelativeAge(
  publishDate: string | null | undefined,
  nowMs: number = Date.now()
): string | null {
  if (!publishDate) return null;
  const parsed = Date.parse(publishDate);
  if (Number.isNaN(parsed)) return null;

  const diffSec = Math.max(0, Math.floor((nowMs - parsed) / 1000));
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}mo ago`;
  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears}y ago`;
}

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

/**
 * Splits text into highlighted and non-highlighted segments for safe React <mark> rendering.
 * Escapes all regex special characters and never injects raw HTML.
 */
export function tokenizeHighlight(
  text: string,
  queries: Array<string | undefined | null>
): HighlightSegment[] {
  if (!text) return [];

  const uniqueTerms = Array.from(
    new Set(
      queries
        .filter(
          (q): q is string => typeof q === "string" && q.trim().length > 0
        )
        .flatMap((q) => q.trim().split(/\s+/))
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
    )
  ).sort((a, b) => b.length - a.length);

  if (uniqueTerms.length === 0) {
    return [{ text, highlighted: false }];
  }

  const pattern = new RegExp(
    `(${uniqueTerms.map(escapeRegExp).join("|")})`,
    "gi"
  );
  const parts = text.split(pattern);
  const lowerTermSet = new Set(uniqueTerms.map((t) => t.toLowerCase()));

  const segments: HighlightSegment[] = [];
  for (const part of parts) {
    if (!part) continue;
    segments.push({
      text: part,
      highlighted: lowerTermSet.has(part.toLowerCase()),
    });
  }
  return segments;
}
