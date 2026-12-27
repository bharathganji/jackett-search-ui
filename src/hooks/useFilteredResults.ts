import { useEffect, useMemo, useRef, useState } from "react";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import type {
  JackettSearchResult,
  QualityPresetId,
  StructuredFacetFilters,
} from "@/types/search";

import {
  type AvailableFacetOptions,
  collectAvailableFacets,
  stabilizeAvailableFacets,
} from "../lib/availableFacets";
import { scoreWithoutPositiveFilter } from "../lib/emptyFilterScoring";
import {
  CODEC_FACET_OPTIONS,
  type FacetMatchCounts,
  HDR_FACET_OPTIONS,
  PUBLISH_AGE_FACET_OPTIONS,
  QUALITY_FACET_OPTIONS,
  SOURCE_FACET_OPTIONS,
  TRACKER_TYPE_FACET_OPTIONS,
  TV_PACK_MODE_OPTIONS,
  computeFacetCounts,
} from "../lib/facetCounts";
import {
  type FacetMatchContext,
  hasActiveFacetFilters,
  matchesStructuredFacets,
  prepareFacetFilters,
} from "../lib/facetMatching";
import type { FuzzySearchOptions } from "../lib/fuzzySearch";
import { promoteMatchingMirror } from "../lib/mirrorGrouping";
import {
  type QualityProfile,
  resolveQualityProfile,
  sortByQualityPreset,
} from "../lib/qualityProfiles";
import { registerRelevanceClone } from "../lib/resultAliasRegistry";
import { getResultKey } from "../lib/resultNormalizer";
import { compareSearchResults } from "../lib/searchDisplay";
import {
  compileTerms,
  matchesAnyExclusion,
  parseFilterQuery,
  scoreFallbackItems,
} from "../lib/searchScoring";
import {
  type ReleaseRules,
  isResultBlockedByRules,
  prepareReleaseRules,
} from "./useReleaseRules";
import { useStreamingThrottledValue } from "./useStreamingThrottledValue";
import type { SortField } from "./useUrlSearchState";

type FuzzySearchFn = (
  results: JackettSearchResult[],
  filter: string,
  scoringQuery?: string,
  options?: FuzzySearchOptions
) => JackettSearchResult[];

let cachedFuzzySearchFn: FuzzySearchFn | null = null;
let fuzzySearchLoadPromise: Promise<FuzzySearchFn> | null = null;

/**
 * Prefetches the Fuse.js fuzzy search module before the user types a positive
 * in-table filter query (e.g. on filter input focus).
 */
export function prefetchFuzzySearch(): Promise<FuzzySearchFn> {
  if (cachedFuzzySearchFn) {
    return Promise.resolve(cachedFuzzySearchFn);
  }
  if (!fuzzySearchLoadPromise) {
    fuzzySearchLoadPromise = import("../lib/fuzzySearch")
      .then((mod) => {
        cachedFuzzySearchFn = mod.advancedFuzzySearch;
        return mod.advancedFuzzySearch;
      })
      .catch((error: unknown) => {
        fuzzySearchLoadPromise = null;
        throw error;
      });
  }
  return fuzzySearchLoadPromise;
}

function filterWithSubstringFallback(
  items: JackettSearchResult[],
  positiveQuery: string,
  exclusions: string[],
  searchQuery: string
): JackettSearchResult[] {
  const exclusionsLower = exclusions.map((e) => e.toLowerCase());
  const candidates =
    exclusionsLower.length > 0
      ? items.filter((item) => !matchesAnyExclusion(item, exclusionsLower))
      : items;
  const terms = compileTerms(positiveQuery);
  if (terms.length === 0) {
    return scoreWithoutPositiveFilter(candidates, [], searchQuery);
  }
  return scoreFallbackItems(candidates, terms);
}

export {
  CODEC_FACET_OPTIONS,
  HDR_FACET_OPTIONS,
  PUBLISH_AGE_FACET_OPTIONS,
  QUALITY_FACET_OPTIONS,
  SOURCE_FACET_OPTIONS,
  TRACKER_TYPE_FACET_OPTIONS,
  TV_PACK_MODE_OPTIONS,
  type FacetMatchCounts,
};

const STREAMING_FACET_COUNT_THROTTLE_MS = 250;

interface UseFilteredResultsProps {
  results: JackettSearchResult[];
  filter: string;
  searchQuery: string;
  selectedIndexerFilters: string[];
  sortField: SortField;
  sortDirection: "asc" | "desc";
  isStreaming?: boolean | undefined;
  facets?: StructuredFacetFilters;
  qualityPreset?: QualityPresetId;
  customQualityProfiles?: readonly QualityProfile[] | undefined;
  liveInfoHashes?: ReadonlySet<string> | undefined;
  sentKeys?: ReadonlySet<string> | undefined;
  hiddenKeys?: ReadonlySet<string> | undefined;
  releaseRules?: ReleaseRules | undefined;
  bypassReleaseRules?: boolean | undefined;
  newOnly?: boolean | undefined;
  unseenKeys?: ReadonlySet<string> | undefined;
}

export function useFilteredResults({
  results,
  filter,
  searchQuery,
  selectedIndexerFilters,
  sortField,
  sortDirection,
  isStreaming = false,
  facets = DEFAULT_FACET_FILTERS,
  qualityPreset = DEFAULT_QUALITY_PRESET,
  customQualityProfiles,
  liveInfoHashes,
  sentKeys,
  hiddenKeys,
  releaseRules,
  bypassReleaseRules = false,
  newOnly = false,
  unseenKeys,
}: UseFilteredResultsProps) {
  const { visibleResults, hiddenInResultsCount, blockedByRulesCount } =
    useMemo(() => {
      const hasHidden = Boolean(hiddenKeys && hiddenKeys.size > 0);
      const hasRules = Boolean(
        !bypassReleaseRules &&
        releaseRules &&
        (releaseRules.blockedGroups.length > 0 ||
          releaseRules.blockedKeywords.length > 0)
      );
      if (!hasHidden && !hasRules) {
        return {
          visibleResults: results,
          hiddenInResultsCount: 0,
          blockedByRulesCount: 0,
        };
      }
      const preparedRules = hasRules
        ? prepareReleaseRules(releaseRules!)
        : undefined;
      const visible: JackettSearchResult[] = [];
      let hiddenCount = 0;
      let blockedCount = 0;
      for (let i = 0; i < results.length; i++) {
        const r = results[i];
        if (!r) continue;
        if (hasHidden && hiddenKeys!.has(getResultKey(r))) {
          hiddenCount++;
        } else if (
          hasRules &&
          isResultBlockedByRules(r, releaseRules!, preparedRules)
        ) {
          blockedCount++;
        } else {
          visible.push(r);
        }
      }
      return {
        visibleResults: visible,
        hiddenInResultsCount: hiddenCount,
        blockedByRulesCount: blockedCount,
      };
    }, [results, hiddenKeys, releaseRules, bypassReleaseRules]);

  const effectiveVisibleResultsForFacets = useStreamingThrottledValue(
    visibleResults,
    isStreaming,
    STREAMING_FACET_COUNT_THROTTLE_MS
  );
  const prevAvailableFacetsRef = useRef<AvailableFacetOptions | null>(null);

  const {
    availableYears,
    hasFreeleech,
    hasVideoFacets,
    hasTvResults,
    availableSeasons,
    availableAudio,
    availableLanguages,
    availableAudioFlags,
    availableEditions,
    availableReleaseGroups,
    hasTrackerTypes,
  } = useMemo(() => {
    const next = collectAvailableFacets(effectiveVisibleResultsForFacets);
    const stabilized = stabilizeAvailableFacets(
      prevAvailableFacetsRef.current,
      next
    );
    prevAvailableFacetsRef.current = stabilized;
    return stabilized;
  }, [effectiveVisibleResultsForFacets]);

  const facetContext = useMemo<FacetMatchContext | undefined>(() => {
    if (!liveInfoHashes && !sentKeys) return undefined;
    return { liveInfoHashes, sentKeys };
  }, [liveInfoHashes, sentKeys]);

  const parsedFilter = useMemo(
    () => parseFilterQuery((filter || "").trim()),
    [filter]
  );
  const hasPositiveFilter = parsedFilter.positiveQuery.length > 0;

  const [fuzzySearchFn, setFuzzySearchFn] = useState<FuzzySearchFn | null>(
    () => cachedFuzzySearchFn
  );
  const [failedFilter, setFailedFilter] = useState<string | null>(null);
  const fuzzyLoadFailed = failedFilter !== null && failedFilter === filter;

  useEffect(() => {
    if (failedFilter !== null && failedFilter !== filter) {
      setFailedFilter(null);
    }
  }, [failedFilter, filter]);

  useEffect(() => {
    if (!hasPositiveFilter || fuzzySearchFn || fuzzyLoadFailed) return;
    let cancelled = false;
    void prefetchFuzzySearch()
      .then((fn) => {
        if (!cancelled) {
          setFuzzySearchFn(() => fn);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFailedFilter(filter);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [hasPositiveFilter, fuzzySearchFn, fuzzyLoadFailed, filter]);

  const isFuzzyLoading =
    hasPositiveFilter && !fuzzySearchFn && !fuzzyLoadFailed;

  // Base set after indexer mirror promotion & text/fuzzy filter (before structured facets).
  // Uses the Fuse-free scoring path when no positive filter is active so Fuse.js is never
  // loaded on initial results render, falls back to Fuse-free substring matching if the
  // async fuzzySearch chunk fails to load, and runs Fuse.js once loaded.
  const baseForFacets = useMemo(() => {
    let processed = visibleResults;

    if (selectedIndexerFilters.length > 0) {
      const indexerSet = new Set(selectedIndexerFilters);
      const promoted: JackettSearchResult[] = [];
      for (let i = 0; i < processed.length; i++) {
        const r = processed[i];
        if (!r) continue;
        const match = promoteMatchingMirror(r, indexerSet, false);
        if (match) promoted.push(match);
      }
      processed = promoted;
    }

    if (!hasPositiveFilter) {
      return scoreWithoutPositiveFilter(
        processed,
        parsedFilter.exclusions,
        searchQuery
      );
    }

    if (!fuzzySearchFn) {
      if (fuzzyLoadFailed) {
        return filterWithSubstringFallback(
          processed,
          parsedFilter.positiveQuery,
          parsedFilter.exclusions,
          searchQuery
        );
      }
      return scoreWithoutPositiveFilter(
        processed,
        parsedFilter.exclusions,
        searchQuery
      );
    }

    return fuzzySearchFn(processed, filter, searchQuery, {
      skipSort: true,
    });
  }, [
    visibleResults,
    selectedIndexerFilters,
    hasPositiveFilter,
    fuzzySearchFn,
    fuzzyLoadFailed,
    parsedFilter.positiveQuery,
    parsedFilter.exclusions,
    filter,
    searchQuery,
  ]);

  const effectiveBaseForFacetCounts = useStreamingThrottledValue(
    baseForFacets,
    isStreaming,
    STREAMING_FACET_COUNT_THROTTLE_MS
  );

  // Single-pass cross-filtered live counts for all facet groups
  const facetCounts = useMemo<FacetMatchCounts>(
    () =>
      computeFacetCounts(
        effectiveBaseForFacetCounts,
        facets,
        selectedIndexerFilters,
        Date.now(),
        facetContext
      ),
    [effectiveBaseForFacetCounts, facets, selectedIndexerFilters, facetContext]
  );

  // Derive filtered results directly from baseForFacets (zero redundant fuzzy search calls)
  const filteredResults = useMemo(() => {
    if (!hasActiveFacetFilters(facets)) {
      return baseForFacets;
    }

    const indexerSet =
      selectedIndexerFilters.length > 0
        ? new Set(selectedIndexerFilters)
        : null;
    const hasMirrorFacetFilter =
      facets.freeleechOnly ||
      facets.hideDead ||
      facets.minSeeders !== null ||
      (facets.trackerType !== null && facets.trackerType !== undefined);
    const mirrorExtra = hasMirrorFacetFilter
      ? {
          hideDead: facets.hideDead,
          minSeeders: facets.minSeeders,
          trackerType: facets.trackerType ?? null,
        }
      : undefined;
    const nowMs = Date.now();
    const prepared = prepareFacetFilters(facets, facetContext);
    const filtered: JackettSearchResult[] = [];

    for (let i = 0; i < baseForFacets.length; i++) {
      const item = baseForFacets[i];
      if (!item) continue;

      let candidate = item;
      if (hasMirrorFacetFilter) {
        const promoted = promoteMatchingMirror(
          item,
          indexerSet ?? selectedIndexerFilters,
          facets.freeleechOnly,
          mirrorExtra
        );
        if (!promoted) continue;
        if (promoted !== item && item.Relevance !== undefined) {
          candidate = registerRelevanceClone(
            {
              ...promoted,
              Relevance: item.Relevance,
            },
            promoted
          );
        } else {
          candidate = promoted;
        }
      }

      if (
        matchesStructuredFacets(
          candidate,
          facets,
          nowMs,
          facetContext,
          prepared
        )
      ) {
        filtered.push(candidate);
      }
    }

    return filtered;
  }, [baseForFacets, selectedIndexerFilters, facets, facetContext]);

  const newFilteredResults = useMemo(() => {
    if (!newOnly || !unseenKeys) return filteredResults;
    return filteredResults.filter((item) => unseenKeys.has(getResultKey(item)));
  }, [filteredResults, newOnly, unseenKeys]);

  const activeQualityProfile = useMemo<QualityProfile>(
    () => resolveQualityProfile(qualityPreset, customQualityProfiles),
    [qualityPreset, customQualityProfiles]
  );

  const activeProfileWeights =
    sortField === "BestMatch" ? activeQualityProfile.weights : null;
  const activeScoringProfile = useMemo<QualityProfile | null>(() => {
    if (!activeProfileWeights) return null;
    return {
      id: qualityPreset,
      label: "",
      shortLabel: "",
      description: "",
      builtIn: false,
      weights: activeProfileWeights,
    };
  }, [activeProfileWeights, qualityPreset]);

  // Decoupled sorting using O(N) quality preset sorting or safe multi-type comparator
  const sortedResults = useMemo(() => {
    if (sortField === "BestMatch") {
      return sortByQualityPreset(
        newFilteredResults,
        activeScoringProfile ?? qualityPreset,
        sortDirection
      );
    }
    return [...newFilteredResults].sort((a, b) =>
      compareSearchResults(a, b, sortField, sortDirection)
    );
  }, [
    activeScoringProfile,
    newFilteredResults,
    qualityPreset,
    sortField,
    sortDirection,
  ]);

  return {
    baseForFacets,
    sortedResults,
    totalResults: sortedResults.length,
    isFuzzyLoading,
    activeQualityProfile,
    hiddenInResultsCount,
    blockedByRulesCount,
    availableYears,
    hasFreeleech,
    hasVideoFacets,
    hasTvResults,
    availableSeasons,
    availableAudio,
    availableLanguages,
    availableAudioFlags,
    availableEditions,
    availableReleaseGroups,
    hasTrackerTypes,
    facetCounts,
  };
}
