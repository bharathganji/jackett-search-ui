import type { JackettSearchResult } from "../types/search";
import {
  registerRelevanceClone,
  resolveCanonicalResult,
} from "./resultAliasRegistry";

// Pre-compile static patterns
const sePattern = /s\d{1,2}e\d{1,2}/i;
const yearPattern = /\b(19|20)\d{2}\b/;

/**
 * Escapes special characters in a string for use in a regular expression
 */
export function escapeRegExp(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export type ProcessedTerm = {
  original: string;
  lower: string;
  regex: RegExp;
  hasSePattern: boolean;
  hasYearPattern: boolean;
};

export interface NormalizedResultFields {
  titleLower: string;
  detailsLower: string;
  indexerLower: string;
  yearLower: string | null;
}

const normalizedFieldsCache = new WeakMap<
  JackettSearchResult,
  NormalizedResultFields
>();

export function getNormalizedFields(
  result: JackettSearchResult
): NormalizedResultFields {
  const canonical = resolveCanonicalResult(result);
  const cached = normalizedFieldsCache.get(canonical);
  if (cached) {
    return cached;
  }

  const fields: NormalizedResultFields = {
    titleLower: canonical.Title.toLowerCase(),
    detailsLower: (canonical.Details || "").toLowerCase(),
    indexerLower: (canonical.IndexerId || "").toLowerCase(),
    yearLower:
      canonical.Year != null ? String(canonical.Year).toLowerCase() : null,
  };

  normalizedFieldsCache.set(canonical, fields);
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
export function calculateRelevance(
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

export function compileTerms(query: string): ProcessedTerm[] {
  const rawTerms = query.split(/\s+/).filter((t) => t.length > 1);
  return rawTerms.map((t) => ({
    original: t,
    lower: t.toLowerCase(),
    regex: new RegExp(`\\b${escapeRegExp(t)}\\b`, "i"),
    hasSePattern: sePattern.test(t),
    hasYearPattern: yearPattern.test(t),
  }));
}

export function scoreFallbackItems(
  items: JackettSearchResult[],
  terms: ProcessedTerm[],
  scoredSourceMap?: WeakMap<JackettSearchResult, JackettSearchResult>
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
      const scoredItem = registerRelevanceClone(
        {
          ...r,
          Relevance: relevance,
        },
        r
      );
      scoredSourceMap?.set(scoredItem, r);
      matched.push(scoredItem);
    }
  }
  return matched;
}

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

export function matchesAnyExclusion(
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
