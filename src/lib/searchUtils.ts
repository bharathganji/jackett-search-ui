import Fuse from "fuse.js";

import type {
  JackettSearchResult,
  PublishAgePreset,
  SizePreset,
  StructuredFacetFilters,
  TrackerTypeFilter,
} from "../types/search";
import { getResultMirrors } from "./mirrorGrouping";
import { getParsedRelease } from "./releaseParser";

export {
  filterValidSearchResults,
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getResultKey,
  getRowId,
  isValidSearchResult,
  normalizeSearchResult,
} from "./resultNormalizer";
export {
  createIncrementalMirrorGrouper,
  createMirrorGroupIndex,
  getResultMirrors,
  IncrementalMirrorGrouper,
  mergeGroupedResults,
  MirrorGroupIndex,
  promoteMatchingMirror,
  rankMirrors,
} from "./mirrorGrouping";
export {
  getParsedRelease,
  isTvResult,
  isVideoLikeResult,
  parseReleaseTitle,
  type ParsedReleaseInfo,
} from "./releaseParser";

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
let lastScoredSourceMap = new WeakMap<
  JackettSearchResult,
  JackettSearchResult
>();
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
      const scoredItem: JackettSearchResult = {
        ...r,
        Relevance: relevance,
      };
      lastScoredSourceMap.set(scoredItem, r);
      matched.push(scoredItem);
    }
  }
  return matched;
}

interface ArrayDelta {
  replacedIndices: number[];
  appendStart: number;
}

/**
 * Analyzes the difference between a previous snapshot and the next array.
 * Returns a delta descriptor if `next` is an append-only extension or has sparse
 * in-place replacements (e.g., incremental mirror grouping updating a subset of groups),
 * or `null` when a full rebuild is required (empty previous, shrunk array, or non-sparse replacement).
 */
function analyzeArrayDelta(
  prev: JackettSearchResult[],
  next: JackettSearchResult[]
): ArrayDelta | null {
  if (prev.length === 0 || next.length < prev.length) {
    return null;
  }

  const maxSparseReplacements = Math.floor(prev.length * 0.5);
  const replacedIndices: number[] = [];

  for (let i = 0; i < prev.length; i++) {
    if (prev[i] !== next[i]) {
      replacedIndices.push(i);
      if (
        replacedIndices.length >= prev.length ||
        replacedIndices.length > maxSparseReplacements
      ) {
        return null;
      }
    }
  }

  return {
    replacedIndices,
    appendStart: prev.length,
  };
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
  lastScoredSourceMap = new WeakMap<JackettSearchResult, JackettSearchResult>();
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
export interface ParsedFilterQuery {
  positiveQuery: string;
  exclusions: string[];
}

/**
 * Splits a filter string into positive search query and `-term` negative exclusion tokens.
 */
export function parseFilterQuery(rawFilter: string): ParsedFilterQuery {
  const tokens = (rawFilter || "").trim().split(/\s+/).filter(Boolean);
  const positive: string[] = [];
  const exclusions: string[] = [];
  const seenExclusions = new Set<string>();

  for (const token of tokens) {
    if (token.startsWith("-") && token.length > 1) {
      const excluded = token.slice(1).trim();
      const lower = excluded.toLowerCase();
      if (excluded && !seenExclusions.has(lower)) {
        seenExclusions.add(lower);
        exclusions.push(excluded);
      }
    } else {
      positive.push(token);
    }
  }

  return {
    positiveQuery: positive.join(" "),
    exclusions,
  };
}

function matchesAnyExclusion(
  result: JackettSearchResult,
  exclusionsLower: string[]
): boolean {
  if (exclusionsLower.length === 0) return false;
  const { titleLower, detailsLower, indexerLower, yearLower } =
    getNormalizedFields(result);
  for (let i = 0; i < exclusionsLower.length; i++) {
    const ex = exclusionsLower[i];
    if (!ex) continue;
    if (
      titleLower.includes(ex) ||
      detailsLower.includes(ex) ||
      indexerLower.includes(ex) ||
      (yearLower !== null && yearLower === ex)
    ) {
      return true;
    }
  }
  return false;
}

export function advancedFuzzySearch(
  results: JackettSearchResult[],
  filter: string,
  scoringQuery?: string,
  options?: FuzzySearchOptions
): JackettSearchResult[] {
  const cleanFilter = (filter || "").trim();
  const cleanScoring = (scoringQuery || "").trim();
  const skipSort = options?.skipSort === true;
  const { positiveQuery, exclusions } = parseFilterQuery(cleanFilter);
  const exclusionsLower = exclusions.map((e) => e.toLowerCase());

  const applyExclusions = (
    items: JackettSearchResult[]
  ): JackettSearchResult[] => {
    if (exclusionsLower.length === 0) return items;
    return items.filter((item) => !matchesAnyExclusion(item, exclusionsLower));
  };

  // 1. If no positive in-table filter is active, do NOT fuzzy-prune; only apply `-term` exclusions if any!
  if (!positiveQuery) {
    const emptyDelta =
      lastEmptyFilterScoring === cleanScoring
        ? analyzeArrayDelta(lastEmptyFilterSnapshot, results)
        : null;

    if (emptyDelta) {
      const terms = lastEmptyFilterTerms;
      const { replacedIndices, appendStart } = emptyDelta;

      for (let i = 0; i < replacedIndices.length; i++) {
        const idx = replacedIndices[i]!;
        const r = results[idx];
        if (!r) continue;
        lastEmptyFilterSnapshot[idx] = r;
        lastEmptyFilterScored[idx] = {
          ...r,
          Relevance: cleanScoring
            ? calculateRelevance(r, terms, 1)
            : Math.min(1, (Number(r.Seeders) || 0) / 1000),
        };
      }

      if (appendStart < results.length) {
        for (let i = appendStart; i < results.length; i++) {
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
      return applyExclusions([...lastEmptyFilterScored]);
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
    return applyExclusions([...scored]);
  }

  // 2. An explicit positive filter IS active -> filter results using Fuse.js
  const fuseDelta =
    lastFuseInstance !== null
      ? analyzeArrayDelta(lastFuseSnapshot, results)
      : null;

  if (fuseDelta && lastFuseInstance) {
    const { replacedIndices, appendStart } = fuseDelta;
    const replacedOldSet =
      replacedIndices.length > 0 ? new Set<JackettSearchResult>() : null;
    const changedItems: JackettSearchResult[] = [];

    if (replacedOldSet) {
      for (let i = 0; i < replacedIndices.length; i++) {
        const idx = replacedIndices[i]!;
        const oldItem = lastFuseSnapshot[idx];
        const nextItem = results[idx];
        if (oldItem) {
          replacedOldSet.add(oldItem);
        }
        if (nextItem) {
          lastFuseSnapshot[idx] = nextItem;
          changedItems.push(nextItem);
        }
      }
      lastFuseInstance.remove((doc) => replacedOldSet.has(doc));
    }

    for (let i = appendStart; i < results.length; i++) {
      const item = results[i];
      if (item) {
        lastFuseSnapshot.push(item);
        changedItems.push(item);
      }
    }

    for (let i = 0; i < changedItems.length; i++) {
      const item = changedItems[i];
      if (item) {
        lastFuseInstance.add(item);
      }
    }

    // Delta-only scoring when positive filter query is unchanged
    if (lastSearchFilter === positiveQuery) {
      if (changedItems.length > 0 || replacedOldSet) {
        let survivingMatches = lastScoredMatches;
        if (replacedOldSet) {
          survivingMatches = lastScoredMatches.filter((entry) => {
            const source = lastScoredSourceMap.get(entry);
            return !source || !replacedOldSet.has(source);
          });
        }

        const deltaFuse =
          changedItems.length > 0
            ? new Fuse([...changedItems], FUSE_OPTIONS)
            : null;
        const deltaFuseResults = deltaFuse
          ? deltaFuse.search(positiveQuery)
          : [];

        if (deltaFuseResults.length > 0) {
          const deltaScored = deltaFuseResults.map((fr) => {
            const scoredItem: JackettSearchResult = {
              ...fr.item,
              Relevance: calculateRelevance(fr.item, lastSearchTerms, fr.score),
            };
            lastScoredSourceMap.set(scoredItem, fr.item);
            return scoredItem;
          });

          if (lastUsedFallback) {
            // Transition from fallback to Fuse matches: discard prior fallback matches
            lastUsedFallback = false;
            lastScoredMatches = deltaScored;
          } else {
            lastScoredMatches = [...survivingMatches, ...deltaScored];
          }
        } else if (lastUsedFallback) {
          const deltaFallback = scoreFallbackItems(
            changedItems,
            lastSearchTerms
          );
          lastScoredMatches =
            deltaFallback.length > 0
              ? [...survivingMatches, ...deltaFallback]
              : survivingMatches;
        } else if (survivingMatches.length === 0 && replacedOldSet) {
          // All previous Fuse matches were replaced by non-matching items -> recompute fallback
          lastUsedFallback = true;
          lastScoredMatches = scoreFallbackItems(results, lastSearchTerms);
        } else {
          lastScoredMatches = survivingMatches;
        }
      }

      const finalMatches = applyExclusions(lastScoredMatches);
      return skipSort
        ? [...finalMatches]
        : [...finalMatches].sort(
            (a, b) => (b.Relevance || 0) - (a.Relevance || 0)
          );
    }

    // Filter changed on incremental dataset: reuse existing Fuse instance without rebuild
    const terms = compileTerms(positiveQuery);
    const fuseResults = lastFuseInstance.search(positiveQuery);
    lastSearchFilter = positiveQuery;
    lastSearchTerms = terms;

    if (fuseResults.length > 0) {
      lastUsedFallback = false;
      lastScoredMatches = fuseResults.map((fr) => {
        const scoredItem: JackettSearchResult = {
          ...fr.item,
          Relevance: calculateRelevance(fr.item, terms, fr.score),
        };
        lastScoredSourceMap.set(scoredItem, fr.item);
        return scoredItem;
      });
    } else {
      lastUsedFallback = true;
      lastScoredMatches = scoreFallbackItems(results, terms);
    }

    const finalMatches = applyExclusions(lastScoredMatches);
    return skipSort
      ? [...finalMatches]
      : [...finalMatches].sort(
          (a, b) => (b.Relevance || 0) - (a.Relevance || 0)
        );
  }

  // Full rebuild when results were replaced or shrunk (copy caller array so fuse.add never mutates it)
  const terms = compileTerms(positiveQuery);
  const fuse = new Fuse([...results], FUSE_OPTIONS);
  lastFuseInstance = fuse;
  lastFuseSnapshot = [...results];
  fuseBuildCount++;

  const fuseResults = fuse.search(positiveQuery);
  lastSearchFilter = positiveQuery;
  lastSearchTerms = terms;

  if (fuseResults.length > 0) {
    lastUsedFallback = false;
    lastScoredMatches = fuseResults.map((fr) => {
      const scoredItem: JackettSearchResult = {
        ...fr.item,
        Relevance: calculateRelevance(fr.item, terms, fr.score),
      };
      lastScoredSourceMap.set(scoredItem, fr.item);
      return scoredItem;
    });
  } else {
    lastUsedFallback = true;
    lastScoredMatches = scoreFallbackItems(results, terms);
  }

  const finalMatches = applyExclusions(lastScoredMatches);
  return skipSort
    ? [...finalMatches]
    : [...finalMatches].sort((a, b) => (b.Relevance || 0) - (a.Relevance || 0));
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

const PUBLISH_AGE_MS: Record<PublishAgePreset, number> = {
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
  "1y": 365 * 24 * 60 * 60 * 1000,
};

export function matchesPublishAge(
  publishTimestamp: number | null,
  preset: PublishAgePreset,
  nowMs: number = Date.now()
): boolean {
  if (publishTimestamp === null) return false;
  return nowMs - publishTimestamp <= PUBLISH_AGE_MS[preset];
}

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

export interface CachedFacetMetadata {
  seeders: number;
  bytes: number;
  sizePreset: SizePreset;
  year: number | null;
  qualities: ReadonlySet<string>;
  codecs: ReadonlySet<string>;
  source: string | null;
  hdr: readonly string[];
  audio: string | null;
  releaseGroup: string | null;
  releaseGroupLower: string | null;
  seasonNumber: number | null;
  isSeasonPack: boolean;
  isEpisode: boolean;
  publishTimestamp: number | null;
  trackerType: TrackerTypeFilter | null;
  hasFreeleech: boolean;
}

const facetMetadataCache = new WeakMap<
  JackettSearchResult,
  CachedFacetMetadata
>();

/**
 * Computes and caches per-result structured facet attributes in a WeakMap keyed by
 * result object identity, deriving resolution/codec/source/HDR/audio/TV/group from
 * releaseParser.ts so facets and displayed release badges never drift.
 */
export function getResultFacetMetadata(
  result: JackettSearchResult
): CachedFacetMetadata {
  const cached = facetMetadataCache.get(result);
  if (cached) {
    return cached;
  }

  const seeders = Number(result.Seeders) || 0;
  const bytes = parseSizeBytes(result.Size);
  const sizePreset: SizePreset =
    bytes < 2 * BYTES_PER_GB
      ? "lt2"
      : bytes <= 10 * BYTES_PER_GB
        ? "2to10"
        : "gt10";

  const parsed = getParsedRelease(result);
  const qualities = new Set<string>();
  if (parsed.resolution) {
    qualities.add(parsed.resolution);
  }

  const codecs = new Set<string>();
  if (parsed.videoCodec) {
    codecs.add(parsed.videoCodec);
  }
  if (parsed.source === "REMUX") {
    codecs.add("REMUX");
  }

  const year = getEffectiveResultYear(result);
  const mirrors = getResultMirrors(result);
  let hasFreeleech = false;
  for (let i = 0; i < mirrors.length; i++) {
    if (mirrors[i]?.DownloadVolumeFactor === 0) {
      hasFreeleech = true;
      break;
    }
  }

  let publishTimestamp: number | null = null;
  if (result.PublishDate) {
    const parsedTs = Date.parse(result.PublishDate);
    if (!Number.isNaN(parsedTs)) {
      publishTimestamp = parsedTs;
    }
  }

  const rawTrackerType = result.TrackerType?.trim().toLowerCase();
  const trackerType: TrackerTypeFilter | null =
    rawTrackerType === "public"
      ? "public"
      : rawTrackerType === "private" || rawTrackerType === "semi-private"
        ? "private"
        : null;

  const metadata: CachedFacetMetadata = {
    seeders,
    bytes,
    sizePreset,
    year,
    qualities,
    codecs,
    source: parsed.source,
    hdr: parsed.hdr,
    audio: parsed.audio,
    releaseGroup: parsed.releaseGroup,
    releaseGroupLower: parsed.releaseGroup
      ? parsed.releaseGroup.toLowerCase()
      : null,
    seasonNumber: parsed.seasonNumber,
    isSeasonPack: parsed.isSeasonPack,
    isEpisode: parsed.isEpisode,
    publishTimestamp,
    trackerType,
    hasFreeleech,
  };

  facetMetadataCache.set(result, metadata);
  return metadata;
}

/**
 * Evaluates structured facet filters against a single result.
 */
export function matchesStructuredFacets(
  result: JackettSearchResult,
  facets: StructuredFacetFilters,
  nowMs: number = Date.now()
): boolean {
  const meta = getResultFacetMetadata(result);

  if (facets.hideDead && meta.seeders <= 0) {
    return false;
  }

  if (facets.minSeeders !== null && meta.seeders < facets.minSeeders) {
    return false;
  }

  if (facets.sizePreset !== null && meta.sizePreset !== facets.sizePreset) {
    return false;
  }

  if (facets.qualities.length > 0) {
    let matchesAnyQuality = false;
    for (let i = 0; i < facets.qualities.length; i++) {
      if (meta.qualities.has(facets.qualities[i]!)) {
        matchesAnyQuality = true;
        break;
      }
    }
    if (!matchesAnyQuality) {
      return false;
    }
  }

  if (facets.codecs.length > 0) {
    let matchesAnyCodec = false;
    for (let i = 0; i < facets.codecs.length; i++) {
      if (meta.codecs.has(facets.codecs[i]!)) {
        matchesAnyCodec = true;
        break;
      }
    }
    if (!matchesAnyCodec) {
      return false;
    }
  }

  if (facets.sources && facets.sources.length > 0) {
    if (!meta.source || !facets.sources.includes(meta.source)) {
      return false;
    }
  }

  if (facets.hdr && facets.hdr.length > 0) {
    let matchesAnyHdr = false;
    for (let i = 0; i < facets.hdr.length; i++) {
      if (meta.hdr.includes(facets.hdr[i]!)) {
        matchesAnyHdr = true;
        break;
      }
    }
    if (!matchesAnyHdr) {
      return false;
    }
  }

  if (facets.year !== null && meta.year !== facets.year) {
    return false;
  }

  if (facets.freeleechOnly && !meta.hasFreeleech) {
    return false;
  }

  if (facets.seasons && facets.seasons.length > 0) {
    if (
      meta.seasonNumber === null ||
      !facets.seasons.includes(meta.seasonNumber)
    ) {
      return false;
    }
  }

  if (facets.tvMode === "pack" && !meta.isSeasonPack) {
    return false;
  }
  if (facets.tvMode === "episode" && !meta.isEpisode) {
    return false;
  }

  if (facets.audio && facets.audio.length > 0) {
    if (!meta.audio || !facets.audio.includes(meta.audio)) {
      return false;
    }
  }

  if (facets.releaseGroups && facets.releaseGroups.length > 0) {
    const allowed = facets.releaseGroups.map((g) => g.trim().toLowerCase());
    if (!meta.releaseGroupLower || !allowed.includes(meta.releaseGroupLower)) {
      return false;
    }
  }

  if (
    facets.publishAge !== null &&
    facets.publishAge !== undefined &&
    !matchesPublishAge(meta.publishTimestamp, facets.publishAge, nowMs)
  ) {
    return false;
  }

  if (
    facets.trackerType !== null &&
    facets.trackerType !== undefined &&
    meta.trackerType !== facets.trackerType
  ) {
    return false;
  }

  return true;
}

export function countActiveFacetFilters(
  facets: StructuredFacetFilters
): number {
  return (
    (facets.hideDead ? 1 : 0) +
    (facets.minSeeders !== null ? 1 : 0) +
    (facets.sizePreset !== null ? 1 : 0) +
    facets.qualities.length +
    facets.codecs.length +
    (facets.sources?.length ?? 0) +
    (facets.hdr?.length ?? 0) +
    (facets.year !== null ? 1 : 0) +
    (facets.freeleechOnly ? 1 : 0) +
    (facets.seasons?.length ?? 0) +
    (facets.tvMode ? 1 : 0) +
    (facets.audio?.length ?? 0) +
    (facets.releaseGroups?.length ?? 0) +
    (facets.publishAge ? 1 : 0) +
    (facets.trackerType ? 1 : 0)
  );
}

export function hasActiveFacetFilters(facets: StructuredFacetFilters): boolean {
  return countActiveFacetFilters(facets) > 0;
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
        .filter((t) => t.length >= 2 && !t.startsWith("-"))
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
