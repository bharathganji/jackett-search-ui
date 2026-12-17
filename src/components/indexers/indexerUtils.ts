import type { Indexer } from "@/types/indexer";

export const sortGroups = (groups: Iterable<string>): string[] =>
  Array.from(groups).sort((a, b) => {
    if (a === "Other") return 1;
    if (b === "Other") return -1;
    return a.localeCompare(b);
  });

export const getIndexerGroups = (indexer: Indexer): string[] => {
  if (!indexer.categories?.length) return [];
  return sortGroups(
    new Set(
      indexer.categories.map((cat) =>
        typeof cat === "string" ? cat : (cat as { group: string }).group
      )
    )
  );
};

export interface IndexerHealthBadge {
  label: string;
  variant: "warningSoft" | "destructive" | "successSoft";
  title?: string;
}

export function getIndexerHealthBadge(
  indexer: Indexer
): IndexerHealthBadge | null {
  const circuitState = indexer.circuit_state;
  const cooldownSec =
    typeof indexer.cooldown_remaining_s === "number" &&
    indexer.cooldown_remaining_s > 0
      ? Math.ceil(indexer.cooldown_remaining_s)
      : null;
  const hasError =
    Boolean(indexer.last_error?.trim()) ||
    (typeof indexer.consecutive_failures === "number" &&
      indexer.consecutive_failures > 0);

  if (circuitState === "open") {
    return {
      label: cooldownSec ? `Cooldown ${cooldownSec}s` : "Cooldown",
      variant: "warningSoft",
      title: indexer.last_error?.trim() || "Circuit breaker open",
    };
  }
  if (circuitState === "half_open") {
    return {
      label: "Probing",
      variant: "warningSoft",
      title: indexer.last_error?.trim() || "Circuit breaker half-open",
    };
  }
  if (hasError) {
    return {
      label: "Error",
      variant: "destructive",
      title: indexer.last_error?.trim() || "Indexer error",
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
