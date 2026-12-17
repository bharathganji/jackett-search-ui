import type { IndexerSearchStatus } from "@/types/search";

export interface IndexerStatusSummary {
  total: number;
  pending: number;
  complete: number;
  empty: number;
  cancelled: number;
  succeeded: number;
  failed: Array<{ indexerId: string; error?: string }>;
}

export function summarizeIndexerStatuses(
  indexerStatuses: Record<string, IndexerSearchStatus>
): IndexerStatusSummary | null {
  const entries = Object.values(indexerStatuses);
  if (entries.length === 0) return null;

  let pending = 0;
  let complete = 0;
  let empty = 0;
  let cancelled = 0;
  const failed: Array<{ indexerId: string; error?: string }> = [];

  for (const entry of entries) {
    if (entry.status === "pending") {
      pending++;
    } else if (entry.status === "complete") {
      complete++;
    } else if (entry.status === "empty") {
      empty++;
    } else if (entry.status === "cancelled") {
      cancelled++;
    } else if (entry.status === "failed") {
      failed.push(
        entry.error !== undefined
          ? { indexerId: entry.indexerId, error: entry.error }
          : { indexerId: entry.indexerId }
      );
    }
  }

  return {
    total: entries.length,
    pending,
    complete,
    empty,
    cancelled,
    succeeded: complete + empty,
    failed,
  };
}
