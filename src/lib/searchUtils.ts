import Fuse from "fuse.js";

import type {
  JackettSearchResult,
  StructuredFacetFilters,
} from "../types/search";

function parseFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

function parseCategoryIds(value: unknown): number[] | null {
  if (Array.isArray(value)) {
    const nums = value
      .map((item) => parseFiniteNumber(item))
      .filter((n): n is number => n !== null && Number.isInteger(n));
    return nums.length > 0 ? nums : null;
  }
  const single = parseFiniteNumber(value);
  if (single !== null && Number.isInteger(single)) {
    return [single];
  }
  return null;
}

function isValidHttpUrl(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isValidMagnetUri(value: unknown): value is string {
  return typeof value === "string" && value.trim().startsWith("magnet:");
}

/**
 * Normalizes a raw search result from the backend so both `Year` (PascalCase)
 * and `year` (lowercase) are accepted and coerced to `number | null`, and
 * additive metadata fields are safely parsed and validated.
 */
export function normalizeSearchResult(
  raw: unknown
): JackettSearchResult | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const record = raw as Record<string, unknown>;
  if (typeof record.Title !== "string" || !record.Title.trim()) {
    return null;
  }

  const rawYear = record.Year !== undefined ? record.Year : record.year;
  let normalizedYear: number | null = null;
  if (typeof rawYear === "number" && Number.isFinite(rawYear)) {
    normalizedYear = rawYear;
  } else if (typeof rawYear === "string" && rawYear.trim() !== "") {
    const parsedYear = Number(rawYear.trim());
    if (Number.isFinite(parsedYear)) {
      normalizedYear = parsedYear;
    }
  }

  const rawLeechers =
    record.Leechers !== null && record.Leechers !== undefined
      ? record.Leechers
      : record.Peers;

  const normalized: JackettSearchResult = {
    Title: record.Title,
    Link: typeof record.Link === "string" ? record.Link : "",
    InfoHash: typeof record.InfoHash === "string" ? record.InfoHash : null,
    Seeders:
      typeof record.Seeders === "number"
        ? record.Seeders
        : Number(record.Seeders) || 0,
    Leechers: parseFiniteNumber(rawLeechers),
    Size:
      typeof record.Size === "number" || typeof record.Size === "string"
        ? record.Size
        : 0,
    IndexerId: typeof record.IndexerId === "string" ? record.IndexerId : "",
    Year: normalizedYear,
    Details: typeof record.Details === "string" ? record.Details : "",
  };

  if (typeof record.Relevance === "number") {
    normalized.Relevance = record.Relevance;
  }

  if (typeof record.PublishDate === "string" && record.PublishDate.trim()) {
    const parsedDate = Date.parse(record.PublishDate.trim());
    normalized.PublishDate = Number.isNaN(parsedDate)
      ? null
      : record.PublishDate.trim();
  } else if (record.PublishDate === null) {
    normalized.PublishDate = null;
  }

  if (record.Category !== undefined) {
    normalized.Category = parseCategoryIds(record.Category);
  }

  if (typeof record.CategoryDesc === "string" && record.CategoryDesc.trim()) {
    normalized.CategoryDesc = record.CategoryDesc.trim();
  } else if (record.CategoryDesc === null) {
    normalized.CategoryDesc = null;
  }

  if (record.Grabs !== undefined) {
    normalized.Grabs = parseFiniteNumber(record.Grabs);
  }

  if (record.DownloadVolumeFactor !== undefined) {
    normalized.DownloadVolumeFactor = parseFiniteNumber(
      record.DownloadVolumeFactor
    );
  }

  if (record.UploadVolumeFactor !== undefined) {
    normalized.UploadVolumeFactor = parseFiniteNumber(
      record.UploadVolumeFactor
    );
  }

  if (record.MagnetUri !== undefined) {
    normalized.MagnetUri = isValidMagnetUri(record.MagnetUri)
      ? record.MagnetUri.trim()
      : null;
  }

  if (record.DownloadLink !== undefined) {
    normalized.DownloadLink = isValidHttpUrl(record.DownloadLink)
      ? record.DownloadLink.trim()
      : null;
  }

  return normalized;
}

/**
 * Validates basic structure of a search result
 */
export function isValidSearchResult(result: JackettSearchResult): boolean {
  return !!(
    result &&
    result.Title &&
    typeof result.Title === "string" &&
    result.Title.trim()
  );
}

/**
 * Function to filter valid search results
 */
export function filterValidSearchResults(
  results: JackettSearchResult[]
): JackettSearchResult[] {
  return results.filter(isValidSearchResult);
}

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

// Incremental Fuse index cache
let lastFuseSnapshot: JackettSearchResult[] = [];
let lastFuseInstance: Fuse<JackettSearchResult> | null = null;
let fuseBuildCount = 0;

const FUSE_OPTIONS = {
  keys: ["Title", "Year", "Details", "IndexerId"],
  threshold: 0.4,
  includeScore: true,
  useExtendedSearch: true,
};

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
    if (!cleanScoring) {
      return results.map((r) => ({
        ...r,
        Relevance: Math.min(1, (Number(r.Seeders) || 0) / 1000),
      }));
    }

    const rawTerms = cleanScoring.split(/\s+/).filter((t) => t.length > 1);
    const terms: ProcessedTerm[] = rawTerms.map((t) => ({
      original: t,
      lower: t.toLowerCase(),
      regex: new RegExp(`\\b${escapeRegExp(t)}\\b`, "i"),
      hasSePattern: sePattern.test(t),
      hasYearPattern: yearPattern.test(t),
    }));

    return results.map((r) => ({
      ...r,
      Relevance: calculateRelevance(r, terms, 1),
    }));
  }

  // 2. An explicit filter IS active -> filter results using Fuse.js
  const rawTerms = cleanFilter.split(/\s+/).filter((t) => t.length > 1);
  const terms: ProcessedTerm[] = rawTerms.map((t) => ({
    original: t,
    lower: t.toLowerCase(),
    regex: new RegExp(`\\b${escapeRegExp(t)}\\b`, "i"),
    hasSePattern: sePattern.test(t),
    hasYearPattern: yearPattern.test(t),
  }));

  // Reuse or incrementally update Fuse instance on append-only growth
  let fuse: Fuse<JackettSearchResult>;
  if (lastFuseInstance && isAppendOnlyExtension(lastFuseSnapshot, results)) {
    fuse = lastFuseInstance;
    for (let i = lastFuseSnapshot.length; i < results.length; i++) {
      const item = results[i];
      if (item) {
        fuse.add(item);
        lastFuseSnapshot.push(item);
      }
    }
  } else {
    fuse = new Fuse(results, FUSE_OPTIONS);
    lastFuseInstance = fuse;
    lastFuseSnapshot = [...results];
    fuseBuildCount++;
  }

  // Search using the filter query
  const fuseResults = fuse.search(cleanFilter);

  // If we have fuzzy results, process them
  if (fuseResults.length > 0) {
    const scored = fuseResults.map((fr) => ({
      ...fr.item,
      Relevance: calculateRelevance(fr.item, terms, fr.score),
    }));
    return skipSort
      ? scored
      : scored.sort((a, b) => (b.Relevance || 0) - (a.Relevance || 0));
  }

  // Fallback: If Fuse finds nothing, try basic inclusion for each term
  const fallbackResults = results
    .map((r) => {
      const { titleLower, detailsLower, indexerLower, yearLower } =
        getNormalizedFields(r);

      const matchedTerms = terms.filter((t) => {
        return (
          titleLower.includes(t.lower) ||
          (yearLower !== null && yearLower === t.lower) ||
          detailsLower.includes(t.lower) ||
          indexerLower.includes(t.lower)
        );
      });
      const score = terms.length > 0 ? matchedTerms.length / terms.length : 0;
      return {
        ...r,
        Relevance: score > 0 ? calculateRelevance(r, terms, 1 - score) : 0,
      };
    })
    .filter((r) => (r.Relevance || 0) > 0.1);

  return skipSort
    ? fallbackResults
    : fallbackResults.sort((a, b) => (b.Relevance || 0) - (a.Relevance || 0));
}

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
    diff = strA.localeCompare(strB, undefined, {
      numeric: true,
      sensitivity: "base",
    });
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
 * Node-safe idle callback scheduler with setTimeout fallback
 */
export const scheduleIdle = (callback: () => void): (() => void) => {
  if (typeof window !== "undefined" && "requestIdleCallback" in window) {
    const handle = window.requestIdleCallback(callback);
    return () => window.cancelIdleCallback(handle);
  }
  const timer = setTimeout(callback, 1);
  return () => clearTimeout(timer);
};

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

/**
 * Stable deduplication / selection key for a torrent result
 */
export function getResultKey(result: JackettSearchResult): string {
  const hash = result.InfoHash?.trim();
  if (hash) return hash.toLowerCase();
  const magnet = result.MagnetUri?.trim();
  if (magnet) return magnet;
  const link = result.Link?.trim();
  if (link) return link;
  return `${result.Title}-${result.IndexerId}`;
}

/**
 * Returns a validated magnet URI for the result, checking MagnetUri first then Link.
 */
export function getPrimaryMagnetUri(
  result: JackettSearchResult
): string | null {
  if (result.MagnetUri && result.MagnetUri.startsWith("magnet:")) {
    return result.MagnetUri;
  }
  if (result.Link && result.Link.startsWith("magnet:")) {
    return result.Link;
  }
  return null;
}

/**
 * Returns a validated HTTP/HTTPS .torrent download URL, checking DownloadLink first then Link.
 */
export function getPrimaryDownloadLink(
  result: JackettSearchResult
): string | null {
  if (result.DownloadLink && isValidHttpUrl(result.DownloadLink)) {
    return result.DownloadLink;
  }
  if (
    result.Link &&
    !result.Link.startsWith("magnet:") &&
    isValidHttpUrl(result.Link)
  ) {
    return result.Link;
  }
  return null;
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
