import type {
  JackettSearchResult,
  StructuredFacetFilters,
} from "../types/search";
import { registerRelevanceClone } from "./resultAliasRegistry";
import {
  type ProcessedTerm,
  calculateRelevance,
  compileTerms,
  matchesAnyExclusion,
} from "./searchScoring";

export interface ArrayDelta {
  replacedIndices: number[];
  appendStart: number;
}

/**
 * Analyzes the difference between a previous snapshot and the next array.
 * Returns a delta descriptor if `next` is an append-only extension or has sparse
 * in-place replacements (e.g., incremental mirror grouping updating a subset of groups),
 * or `null` when a full rebuild is required (empty previous, shrunk array, or non-sparse replacement).
 */
export function analyzeArrayDelta(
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

let lastEmptyFilterSnapshot: JackettSearchResult[] = [];
let lastEmptyFilterScoring: string | null = null;
let lastEmptyFilterTerms: ProcessedTerm[] = [];
let lastEmptyFilterScored: JackettSearchResult[] = [];

/**
 * Resets the empty-filter delta-scoring cache (used by resetFuseCache and tests).
 */
export function resetEmptyFilterCache(): void {
  lastEmptyFilterSnapshot = [];
  lastEmptyFilterScoring = null;
  lastEmptyFilterTerms = [];
  lastEmptyFilterScored = [];
}

const FACET_LIST_KEYS = [
  "qualities",
  "codecs",
  "sources",
  "hdr",
  "seasons",
  "episodes",
  "audio",
  "languages",
  "audioFlags",
  "editions",
  "releaseGroups",
  "musicFormats",
  "musicMedia",
  "bookFormats",
  "genres",
  "tags",
] as const;

export function countActiveFacetFilters(
  facets: StructuredFacetFilters
): number {
  let count =
    Number(facets.hideDead) +
    Number(facets.minSeeders !== null) +
    Number(facets.sizePreset !== null) +
    Number(facets.year !== null) +
    Number(facets.freeleechOnly) +
    Number(Boolean(facets.tvMode)) +
    Number(Boolean(facets.publishAge)) +
    Number(Boolean(facets.trackerType)) +
    Number(Boolean(facets.hideInClient)) +
    Number(facets.minGB != null) +
    Number(facets.maxGB != null);
  for (const key of FACET_LIST_KEYS) count += facets[key]?.length ?? 0;
  return count;
}

export function hasActiveFacetFilters(facets: StructuredFacetFilters): boolean {
  return countActiveFacetFilters(facets) > 0;
}

/**
 * Scores results when no positive fuzzy filter query is active, applying only
 * `-term` exclusions without loading Fuse.js.
 */
export function scoreWithoutPositiveFilter(
  results: JackettSearchResult[],
  exclusions: readonly string[],
  scoringQuery?: string
): JackettSearchResult[] {
  const cleanScoring = (scoringQuery || "").trim();
  const exclusionsLower = exclusions.map((e) => e.toLowerCase());

  const applyExclusions = (
    items: JackettSearchResult[]
  ): JackettSearchResult[] => {
    if (exclusionsLower.length === 0) return items;
    return items.filter((item) => !matchesAnyExclusion(item, exclusionsLower));
  };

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
      lastEmptyFilterScored[idx] = registerRelevanceClone(
        {
          ...r,
          Relevance: cleanScoring
            ? calculateRelevance(r, terms, 1)
            : Math.min(1, (Number(r.Seeders) || 0) / 1000),
        },
        r
      );
    }

    if (appendStart < results.length) {
      for (let i = appendStart; i < results.length; i++) {
        const r = results[i];
        if (!r) continue;
        lastEmptyFilterSnapshot.push(r);
        lastEmptyFilterScored.push(
          registerRelevanceClone(
            {
              ...r,
              Relevance: cleanScoring
                ? calculateRelevance(r, terms, 1)
                : Math.min(1, (Number(r.Seeders) || 0) / 1000),
            },
            r
          )
        );
      }
    }
    return applyExclusions([...lastEmptyFilterScored]);
  }

  const terms = cleanScoring ? compileTerms(cleanScoring) : [];
  const scored = results.map((r) =>
    registerRelevanceClone(
      {
        ...r,
        Relevance: cleanScoring
          ? calculateRelevance(r, terms, 1)
          : Math.min(1, (Number(r.Seeders) || 0) / 1000),
      },
      r
    )
  );

  lastEmptyFilterSnapshot = [...results];
  lastEmptyFilterScoring = cleanScoring;
  lastEmptyFilterTerms = terms;
  lastEmptyFilterScored = scored;
  return applyExclusions([...scored]);
}
