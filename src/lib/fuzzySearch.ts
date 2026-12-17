import Fuse from "fuse.js";

import type { JackettSearchResult } from "../types/search";
import { registerRelevanceClone } from "./resultAliasRegistry";
import {
  type ProcessedTerm,
  calculateRelevance,
  compileTerms,
  matchesAnyExclusion,
  parseFilterQuery,
  scoreFallbackItems,
} from "./searchScoring";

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
            const scoredItem = registerRelevanceClone(
              {
                ...fr.item,
                Relevance: calculateRelevance(
                  fr.item,
                  lastSearchTerms,
                  fr.score
                ),
              },
              fr.item
            );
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
            lastSearchTerms,
            lastScoredSourceMap
          );
          lastScoredMatches =
            deltaFallback.length > 0
              ? [...survivingMatches, ...deltaFallback]
              : survivingMatches;
        } else if (survivingMatches.length === 0 && replacedOldSet) {
          // All previous Fuse matches were replaced by non-matching items -> recompute fallback
          lastUsedFallback = true;
          lastScoredMatches = scoreFallbackItems(
            results,
            lastSearchTerms,
            lastScoredSourceMap
          );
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
        const scoredItem = registerRelevanceClone(
          {
            ...fr.item,
            Relevance: calculateRelevance(fr.item, terms, fr.score),
          },
          fr.item
        );
        lastScoredSourceMap.set(scoredItem, fr.item);
        return scoredItem;
      });
    } else {
      lastUsedFallback = true;
      lastScoredMatches = scoreFallbackItems(
        results,
        terms,
        lastScoredSourceMap
      );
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
      const scoredItem = registerRelevanceClone(
        {
          ...fr.item,
          Relevance: calculateRelevance(fr.item, terms, fr.score),
        },
        fr.item
      );
      lastScoredSourceMap.set(scoredItem, fr.item);
      return scoredItem;
    });
  } else {
    lastUsedFallback = true;
    lastScoredMatches = scoreFallbackItems(results, terms, lastScoredSourceMap);
  }

  const finalMatches = applyExclusions(lastScoredMatches);
  return skipSort
    ? [...finalMatches]
    : [...finalMatches].sort((a, b) => (b.Relevance || 0) - (a.Relevance || 0));
}
