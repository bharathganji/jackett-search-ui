import type { IndexerHealthOverride } from "@/hooks/useIndexers";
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
