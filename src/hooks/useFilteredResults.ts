import { useEffect, useMemo, useState } from "react";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import type {
  JackettSearchResult,
  QualityPresetId,
  StructuredFacetFilters,
} from "@/types/search";

import { scoreWithoutPositiveFilter } from "../lib/emptyFilterScoring";
import {
  AUDIO_FACET_OPTIONS,
  AUDIO_FLAG_FACET_OPTIONS,
  CODEC_FACET_OPTIONS,
  EDITION_FACET_OPTIONS,
  type FacetMatchCounts,
  HDR_FACET_OPTIONS,
  LANGUAGE_FACET_OPTIONS,
  PUBLISH_AGE_FACET_OPTIONS,
  QUALITY_FACET_OPTIONS,
  SOURCE_FACET_OPTIONS,
  TRACKER_TYPE_FACET_OPTIONS,
  TV_PACK_MODE_OPTIONS,
  computeFacetCounts,
} from "../lib/facetCounts";
import {
  type FacetMatchContext,
  getEffectiveResultYear,
  getResultFacetMetadata,
  hasActiveFacetFilters,
  matchesStructuredFacets,
} from "../lib/facetMatching";
import type { FuzzySearchOptions } from "../lib/fuzzySearch";
import {
  getResultMirrors,
  normalizeMirrorTrackerType,
  promoteMatchingMirror,
} from "../lib/mirrorGrouping";
import {
  type QualityProfile,
  resolveQualityProfile,
  sortByQualityPreset,
} from "../lib/qualityProfiles";
import { isTvResult, isVideoLikeResult } from "../lib/releaseParser";
import { registerRelevanceClone } from "../lib/resultAliasRegistry";
import { getResultKey } from "../lib/resultNormalizer";
import { compareSearchResults } from "../lib/searchDisplay";
import { parseFilterQuery } from "../lib/searchScoring";
import {
  type ReleaseRules,
  isResultBlockedByRules,
  prepareReleaseRules,
} from "./useReleaseRules";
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
    fuzzySearchLoadPromise = import("../lib/fuzzySearch").then((mod) => {
      cachedFuzzySearchFn = mod.advancedFuzzySearch;
      return mod.advancedFuzzySearch;
    });
  }
  return fuzzySearchLoadPromise;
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

interface UseFilteredResultsProps {
  results: JackettSearchResult[];
  filter: string;
  searchQuery: string;
  selectedIndexerFilters: string[];
  sortField: SortField;
  sortDirection: "asc" | "desc";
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
    const years = new Set<number>();
    const seasons = new Set<number>();
    const audioSet = new Set<string>();
    const languageSet = new Set<string>();
    const audioFlagSet = new Set<string>();
    const editionSet = new Set<string>();
    const groupCounts = new Map<string, { label: string; count: number }>();
    let freeleech = false;
    let videoLike = false;
    let tvLike = false;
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
      if (!videoLike && isVideoLikeResult(r)) {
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
    }

    const sortedGroups = Array.from(groupCounts.values())
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, 30)
      .map((entry) => entry.label);

    return {
      availableYears: Array.from(years).sort((a, b) => b - a),
      hasFreeleech: freeleech,
      hasVideoFacets: videoLike,
      hasTvResults: tvLike,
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
      availableReleaseGroups: sortedGroups,
      hasTrackerTypes: trackerTypes,
    };
  }, [visibleResults]);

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

  useEffect(() => {
    if (!hasPositiveFilter || fuzzySearchFn) return;
    let cancelled = false;
    void prefetchFuzzySearch().then((fn) => {
      if (!cancelled) {
        setFuzzySearchFn(() => fn);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [hasPositiveFilter, fuzzySearchFn]);

  const isFuzzyLoading = hasPositiveFilter && !fuzzySearchFn;

  // Base set after indexer mirror promotion & text/fuzzy filter (before structured facets).
  // Uses the Fuse-free scoring path when no positive filter is active so Fuse.js is never
  // loaded on initial results render, and runs Fuse.js once loaded when a positive filter is typed.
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

    if (!hasPositiveFilter || !fuzzySearchFn) {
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
    parsedFilter.exclusions,
    filter,
    searchQuery,
  ]);

  // Single-pass cross-filtered live counts for all facet groups
  const facetCounts = useMemo<FacetMatchCounts>(
    () =>
      computeFacetCounts(
        baseForFacets,
        facets,
        selectedIndexerFilters,
        Date.now(),
        facetContext
      ),
    [baseForFacets, facets, selectedIndexerFilters, facetContext]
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
    const releaseGroupsLower =
      facets.releaseGroups && facets.releaseGroups.length > 0
        ? new Set(facets.releaseGroups.map((g) => g.trim().toLowerCase()))
        : undefined;
    const effectiveFacetContext: FacetMatchContext | undefined =
      releaseGroupsLower
        ? { ...facetContext, releaseGroupsLower }
        : facetContext;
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
        matchesStructuredFacets(candidate, facets, nowMs, effectiveFacetContext)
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
