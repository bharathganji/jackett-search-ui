import type { IndexerHealthOverride } from "@/hooks/useIndexers";
import {
  CAPABILITY_FILTER_OPTIONS,
  type CapabilityFilterKey,
  indexerMatchesCapability,
} from "@/lib/indexerCapabilities";
import type { Indexer } from "@/types/indexer";

export const sortGroups = (groups: Iterable<string>): string[] =>
  Array.from(groups).sort((a, b) => {
    if (a === "Other") return 1;
    if (b === "Other") return -1;
    return a.localeCompare(b);
  });

const indexerGroupsCache = new WeakMap<Indexer, string[]>();
const EMPTY_GROUPS: string[] = [];

export const getIndexerGroups = (indexer: Indexer): string[] => {
  const cached = indexerGroupsCache.get(indexer);
  if (cached) return cached;
  if (!indexer.categories?.length) {
    indexerGroupsCache.set(indexer, EMPTY_GROUPS);
    return EMPTY_GROUPS;
  }
  const groups = sortGroups(
    new Set(
      indexer.categories.map((cat) =>
        typeof cat === "string" ? cat : (cat as { group: string }).group
      )
    )
  );
  indexerGroupsCache.set(indexer, groups);
  return groups;
};

export type IndexerHealthFilter = "healthy" | "error" | "cooldown" | "probing";

export const INDEXER_HEALTH_FILTER_LABELS: Record<IndexerHealthFilter, string> =
  {
    healthy: "Healthy",
    error: "Error",
    cooldown: "Cooldown",
    probing: "Probing",
  };

export const INDEXER_HEALTH_FILTER_ORDER: readonly IndexerHealthFilter[] = [
  "healthy",
  "error",
  "cooldown",
  "probing",
];

export interface IndexerHealthBadge {
  label: string;
  variant: "warningSoft" | "destructive" | "successSoft";
  title?: string;
}

export function getIndexerHealthBadge(
  indexer: Indexer,
  healthOverride?: IndexerHealthOverride
): IndexerHealthBadge | null {
  const circuitState =
    healthOverride !== undefined
      ? healthOverride.circuit_state
      : indexer.circuit_state;
  const rawCooldown =
    healthOverride !== undefined
      ? healthOverride.cooldown_remaining_s
      : indexer.cooldown_remaining_s;
  const rawFailures =
    healthOverride !== undefined
      ? healthOverride.consecutive_failures
      : indexer.consecutive_failures;
  const rawLastError =
    healthOverride !== undefined
      ? healthOverride.last_error
      : indexer.last_error;

  const cooldownSec =
    typeof rawCooldown === "number" && rawCooldown > 0
      ? Math.ceil(rawCooldown)
      : null;
  const hasError =
    Boolean(rawLastError?.trim()) ||
    (typeof rawFailures === "number" && rawFailures > 0);

  if (circuitState === "open") {
    return {
      label: cooldownSec ? `Cooldown ${cooldownSec}s` : "Cooldown",
      variant: "warningSoft",
      title: rawLastError?.trim() || "Circuit breaker open",
    };
  }
  if (circuitState === "half_open") {
    return {
      label: "Probing",
      variant: "warningSoft",
      title: rawLastError?.trim() || "Circuit breaker half-open",
    };
  }
  if (hasError) {
    return {
      label: "Error",
      variant: "destructive",
      title: rawLastError?.trim() || "Indexer error",
    };
  }
  if (circuitState === "closed") {
    return {
      label: "Healthy",
      variant: "successSoft",
    };
  }
  return null;
}

export function getIndexerHealthBucket(
  indexer: Indexer,
  healthOverride?: IndexerHealthOverride
): IndexerHealthFilter | null {
  const badge = getIndexerHealthBadge(indexer, healthOverride);
  if (!badge) return null;
  if (badge.label === "Healthy") return "healthy";
  if (badge.label === "Error") return "error";
  if (badge.label === "Probing") return "probing";
  if (badge.label.startsWith("Cooldown")) return "cooldown";
  return null;
}

function formatTrackerTypeLabel(type: string): string {
  return type ? type.charAt(0).toUpperCase() + type.slice(1) : type;
}

export function computeIndexerFilterOptions(indexers: Indexer[]) {
  const categoryCounts = new Map<string, number>();
  const tagMap = new Map<string, number>();
  const typeMap = new Map<string, number>();
  const langMap = new Map<string, number>();
  for (const indexer of indexers) {
    for (const group of getIndexerGroups(indexer)) {
      categoryCounts.set(group, (categoryCounts.get(group) ?? 0) + 1);
    }
    for (const rawTag of indexer.tags ?? []) {
      const tag = rawTag.trim();
      if (tag) tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1);
    }
    const type = indexer.type?.trim().toLowerCase();
    if (type) typeMap.set(type, (typeMap.get(type) ?? 0) + 1);
    const lang = indexer.language?.trim();
    if (lang) langMap.set(lang, (langMap.get(lang) ?? 0) + 1);
  }
  const categoryGroups = sortGroups(categoryCounts.keys()).map((group) => ({
    group,
    count: categoryCounts.get(group) ?? 0,
  }));
  const tagCounts = Array.from(tagMap, ([tag, count]) => ({ tag, count })).sort(
    (a, b) => b.count - a.count || a.tag.localeCompare(b.tag)
  );
  const typeOptions = Array.from(typeMap, ([value, count]) => ({
    value,
    label: formatTrackerTypeLabel(value),
    count,
  })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  const languageOptions = Array.from(langMap, ([value, count]) => ({
    value,
    count,
  })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
  const capabilityOptions = CAPABILITY_FILTER_OPTIONS.map((opt) => ({
    value: opt.key,
    label: opt.label,
    count: indexers.filter((idx) => indexerMatchesCapability(idx, opt.key))
      .length,
  })).filter((opt) => opt.count > 0);
  return {
    categoryGroups,
    tagCounts,
    typeOptions,
    languageOptions,
    capabilityOptions,
  };
}

export function filterIndexersByBaseCriteria(
  indexers: Indexer[],
  criteria: {
    searchFilter: string;
    selectedCategory: string | null;
    selectedTag: string | null;
    selectedType: string | null;
    selectedLanguage: string | null;
    selectedCapability: CapabilityFilterKey | null;
  }
): Indexer[] {
  const query = criteria.searchFilter.trim().toLowerCase();
  const tagLower = criteria.selectedTag?.toLowerCase() ?? null;
  const typeLower = criteria.selectedType?.toLowerCase() ?? null;
  return indexers.filter((indexer) => {
    const displayName = (indexer.name || "").toLowerCase();
    const matchesText =
      !query ||
      indexer.id.toLowerCase().includes(query) ||
      displayName.includes(query);
    const matchesCategory =
      !criteria.selectedCategory ||
      getIndexerGroups(indexer).includes(criteria.selectedCategory);
    const matchesTag =
      !tagLower ||
      Boolean(indexer.tags?.some((t) => t.trim().toLowerCase() === tagLower));
    const matchesType =
      !typeLower || indexer.type?.trim().toLowerCase() === typeLower;
    const matchesLanguage =
      !criteria.selectedLanguage ||
      indexer.language?.trim() === criteria.selectedLanguage;
    const matchesCapability =
      !criteria.selectedCapability ||
      indexerMatchesCapability(indexer, criteria.selectedCapability);
    return (
      matchesText &&
      matchesCategory &&
      matchesTag &&
      matchesType &&
      matchesLanguage &&
      matchesCapability
    );
  });
}
