import { useMemo } from "react";

import {
  DEFAULT_FACET_FILTERS,
  type JackettSearchResult,
  type SizePreset,
  type StructuredFacetFilters,
} from "@/types/search";

import {
  advancedFuzzySearch,
  compareSearchResults,
  getEffectiveResultYear,
  getResultMirrors,
  hasActiveFacetFilters,
  isVideoLikeResult,
  matchesStructuredFacets,
  promoteMatchingMirror,
} from "../lib/searchUtils";

export const QUALITY_FACET_OPTIONS = ["2160p", "1080p", "720p"] as const;
export const CODEC_FACET_OPTIONS = ["HEVC", "x264", "REMUX"] as const;
export const SOURCE_FACET_OPTIONS = [
  "BluRay",
  "WEB-DL",
  "WEBRip",
  "HDTV",
] as const;
export const HDR_FACET_OPTIONS = ["DV", "HDR10+", "HDR"] as const;
export const MIN_SEEDER_FACET_OPTIONS = [5, 20, 50] as const;
export const SIZE_FACET_OPTIONS: readonly SizePreset[] = [
  "lt2",
  "2to10",
  "gt10",
];

export interface FacetMatchCounts {
  hideDead: number;
  minSeeders: Record<number, number>;
  sizePreset: Record<SizePreset, number>;
  qualities: Record<string, number>;
  codecs: Record<string, number>;
  sources: Record<string, number>;
  hdr: Record<string, number>;
  freeleech: number;
}

interface UseFilteredResultsProps {
  results: JackettSearchResult[];
  filter: string;
  searchQuery: string;
  selectedIndexerFilters: string[];
  sortField: keyof JackettSearchResult;
  sortDirection: "asc" | "desc";
  facets?: StructuredFacetFilters;
}

export function useFilteredResults({
  results,
  filter,
  searchQuery,
  selectedIndexerFilters,
  sortField,
  sortDirection,
  facets = DEFAULT_FACET_FILTERS,
}: UseFilteredResultsProps) {
  const { availableYears, hasFreeleech, hasVideoFacets } = useMemo(() => {
    const years = new Set<number>();
    let freeleech = false;
    let videoLike = false;
    for (const r of results) {
      const y = getEffectiveResultYear(r);
      if (y !== null) years.add(y);
      if (
        !freeleech &&
        getResultMirrors(r).some((m) => m.DownloadVolumeFactor === 0)
      ) {
        freeleech = true;
      }
      if (!videoLike && isVideoLikeResult(r)) {
        videoLike = true;
      }
    }
    return {
      availableYears: Array.from(years).sort((a, b) => b - a),
      hasFreeleech: freeleech,
      hasVideoFacets: videoLike,
    };
  }, [results]);

  // Base set after indexer mirror promotion & text/fuzzy filter (before structured facets)
  // Used to compute accurate cross-filtered live facet counts
  const baseForFacets = useMemo(() => {
    let processed = results;

    if (selectedIndexerFilters.length > 0) {
      const promoted: JackettSearchResult[] = [];
      for (const r of processed) {
        const match = promoteMatchingMirror(r, selectedIndexerFilters, false);
        if (match) promoted.push(match);
      }
      processed = promoted;
    }

    if (filter.trim()) {
      return advancedFuzzySearch(processed, filter, searchQuery, {
        skipSort: true,
      });
    }

    return processed;
  }, [results, selectedIndexerFilters, filter, searchQuery]);

  // Cross-filtered live counts for each facet group
  const facetCounts = useMemo<FacetMatchCounts>(() => {
    const countWith = (override: Partial<StructuredFacetFilters>): number => {
      const candidateFacets: StructuredFacetFilters = {
        ...facets,
        ...override,
      };
      let count = 0;
      for (let i = 0; i < baseForFacets.length; i++) {
        const item = baseForFacets[i];
        if (!item) continue;
        // When checking freeleech with active indexer filters, ensure the same mirror matches both
        if (
          candidateFacets.freeleechOnly &&
          selectedIndexerFilters.length > 0
        ) {
          const promoted = promoteMatchingMirror(
            item,
            selectedIndexerFilters,
            true
          );
          if (!promoted) continue;
          if (matchesStructuredFacets(promoted, candidateFacets)) {
            count++;
          }
        } else if (matchesStructuredFacets(item, candidateFacets)) {
          count++;
        }
      }
      return count;
    };

    const minSeeders: Record<number, number> = {};
    for (const preset of MIN_SEEDER_FACET_OPTIONS) {
      minSeeders[preset] = countWith({ minSeeders: preset });
    }

    const sizePreset: Record<SizePreset, number> = {
      lt2: countWith({ sizePreset: "lt2" }),
      "2to10": countWith({ sizePreset: "2to10" }),
      gt10: countWith({ sizePreset: "gt10" }),
    };

    const qualities: Record<string, number> = {};
    for (const q of QUALITY_FACET_OPTIONS) {
      qualities[q] = countWith({ qualities: [q] });
    }

    const codecs: Record<string, number> = {};
    for (const c of CODEC_FACET_OPTIONS) {
      codecs[c] = countWith({ codecs: [c] });
    }

    const sources: Record<string, number> = {};
    for (const s of SOURCE_FACET_OPTIONS) {
      sources[s] = countWith({ sources: [s] });
    }

    const hdr: Record<string, number> = {};
    for (const h of HDR_FACET_OPTIONS) {
      hdr[h] = countWith({ hdr: [h] });
    }

    return {
      hideDead: countWith({ hideDead: true }),
      minSeeders,
      sizePreset,
      qualities,
      codecs,
      sources,
      hdr,
      freeleech: countWith({ freeleechOnly: true }),
    };
  }, [baseForFacets, facets, selectedIndexerFilters]);

  const filteredResults = useMemo(() => {
    let processed = results;

    // 1. Indexer & Freeleech mirror matching + promotion
    if (selectedIndexerFilters.length > 0 || facets.freeleechOnly) {
      const promoted: JackettSearchResult[] = [];
      for (const r of processed) {
        const match = promoteMatchingMirror(
          r,
          selectedIndexerFilters,
          facets.freeleechOnly
        );
        if (match) promoted.push(match);
      }
      processed = promoted;
    }

    // 2. Structured Facet Filtering (before fuzzy matching & sorting)
    if (hasActiveFacetFilters(facets)) {
      processed = processed.filter((r) => matchesStructuredFacets(r, facets));
    }

    // 3. Fuzzy Filtering & Relevance Scoring (skip redundant pre-sort)
    return advancedFuzzySearch(processed, filter, searchQuery, {
      skipSort: true,
    });
  }, [results, filter, searchQuery, selectedIndexerFilters, facets]);

  // 4. Decoupled Sorting using safe multi-type comparator
  const sortedResults = useMemo(
    () =>
      [...filteredResults].sort((a, b) =>
        compareSearchResults(a, b, sortField, sortDirection)
      ),
    [filteredResults, sortField, sortDirection]
  );

  return {
    sortedResults,
    totalResults: sortedResults.length,
    availableYears,
    hasFreeleech,
    hasVideoFacets,
    facetCounts,
  };
}
