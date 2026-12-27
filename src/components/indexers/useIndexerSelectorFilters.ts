import { useCallback, useMemo, useState } from "react";

import type { IndexerHealthOverride } from "@/hooks/useIndexers";
import type { CapabilityFilterKey } from "@/lib/indexerCapabilities";
import type { Indexer } from "@/types/indexer";

import {
  type IndexerHealthFilter,
  computeIndexerFilterOptions,
  filterIndexersByBaseCriteria,
  getIndexerHealthBucket,
} from "./indexerUtils";

interface BaselineHealthIndex {
  counts: Record<IndexerHealthFilter, number>;
  totalWithHealth: number;
  byId: Map<string, { indexer: Indexer; bucket: IndexerHealthFilter | null }>;
}

function computeBaselineHealth(indexers: Indexer[]): BaselineHealthIndex {
  const counts: Record<IndexerHealthFilter, number> = {
    healthy: 0,
    error: 0,
    cooldown: 0,
    probing: 0,
  };
  let totalWithHealth = 0;
  const byId = new Map<
    string,
    { indexer: Indexer; bucket: IndexerHealthFilter | null }
  >();
  for (const indexer of indexers) {
    const bucket = getIndexerHealthBucket(indexer, undefined);
    byId.set(indexer.id, { indexer, bucket });
    if (bucket) {
      counts[bucket] += 1;
      totalWithHealth += 1;
    }
  }
  return { counts, totalWithHealth, byId };
}

function applyHealthOverrides(
  baseline: BaselineHealthIndex,
  healthOverrides?: Record<string, IndexerHealthOverride>
) {
  const overrideEntries = healthOverrides
    ? Object.entries(healthOverrides)
    : [];
  if (overrideEntries.length === 0) {
    return {
      counts: baseline.counts,
      totalWithHealth: baseline.totalWithHealth,
    };
  }
  const counts: Record<IndexerHealthFilter, number> = { ...baseline.counts };
  let totalWithHealth = baseline.totalWithHealth;
  for (const [id, override] of overrideEntries) {
    const base = baseline.byId.get(id);
    if (!base) continue;
    const nextBucket = getIndexerHealthBucket(base.indexer, override);
    if (nextBucket === base.bucket) continue;
    if (base.bucket) {
      counts[base.bucket] -= 1;
      totalWithHealth -= 1;
    }
    if (nextBucket) {
      counts[nextBucket] += 1;
      totalWithHealth += 1;
    }
  }
  return { counts, totalWithHealth };
}

export function useIndexerSelectorFilters(
  indexers: Indexer[],
  healthOverrides?: Record<string, IndexerHealthOverride>
) {
  const [searchFilter, setSearchFilter] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState<string | null>(null);
  const [selectedCapability, setSelectedCapability] =
    useState<CapabilityFilterKey | null>(null);
  const [selectedHealth, setSelectedHealth] =
    useState<IndexerHealthFilter | null>(null);

  const filterOptions = useMemo(
    () => computeIndexerFilterOptions(indexers),
    [indexers]
  );

  const baselineHealth = useMemo(
    () => computeBaselineHealth(indexers),
    [indexers]
  );

  const healthCounts = useMemo(
    () => applyHealthOverrides(baselineHealth, healthOverrides),
    [baselineHealth, healthOverrides]
  );

  const isFiltered =
    searchFilter.trim().length > 0 ||
    selectedCategory !== null ||
    selectedTag !== null ||
    selectedType !== null ||
    selectedLanguage !== null ||
    selectedCapability !== null ||
    selectedHealth !== null;

  const baseFilteredIndexers = useMemo(
    () =>
      filterIndexersByBaseCriteria(indexers, {
        searchFilter,
        selectedCategory,
        selectedTag,
        selectedType,
        selectedLanguage,
        selectedCapability,
      }),
    [
      indexers,
      searchFilter,
      selectedCapability,
      selectedCategory,
      selectedLanguage,
      selectedTag,
      selectedType,
    ]
  );

  const filteredIndexers = useMemo(() => {
    if (!selectedHealth) return baseFilteredIndexers;
    return baseFilteredIndexers.filter(
      (indexer) =>
        getIndexerHealthBucket(indexer, healthOverrides?.[indexer.id]) ===
        selectedHealth
    );
  }, [baseFilteredIndexers, healthOverrides, selectedHealth]);

  const clearFilters = useCallback(() => {
    setSearchFilter("");
    setSelectedCategory(null);
    setSelectedTag(null);
    setSelectedType(null);
    setSelectedLanguage(null);
    setSelectedCapability(null);
    setSelectedHealth(null);
  }, []);

  return {
    ...filterOptions,
    searchFilter,
    setSearchFilter,
    selectedCategory,
    setSelectedCategory,
    selectedTag,
    setSelectedTag,
    selectedType,
    setSelectedType,
    selectedLanguage,
    setSelectedLanguage,
    selectedCapability,
    setSelectedCapability,
    selectedHealth,
    setSelectedHealth,
    healthCounts,
    isFiltered,
    filteredIndexers,
    clearFilters,
  };
}
