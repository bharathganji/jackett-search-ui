import type { JackettSearchResult } from "@/types/search";

import { parseSizeBytes } from "./searchUtils";

export interface CompareWinners {
  seeds: Set<number>;
  size: Set<number>;
  age: Set<number>;
  grabs: Set<number>;
  volume: Set<number>;
  minRatio: Set<number>;
  minSeedTime: Set<number>;
}

function findWinnerIndices(
  values: Array<number | null>,
  mode: "max" | "min"
): Set<number> {
  let bestVal: number | null = null;
  let validCount = 0;
  const distinct = new Set<number>();

  for (const val of values) {
    if (val === null || !Number.isFinite(val)) continue;
    validCount++;
    distinct.add(val);
    if (bestVal === null || (mode === "max" ? val > bestVal : val < bestVal)) {
      bestVal = val;
    }
  }

  // Only highlight winners when at least 2 valid items exist and values differ
  if (bestVal === null || validCount < 2 || distinct.size < 2) {
    return new Set<number>();
  }

  const winners = new Set<number>();
  values.forEach((val, idx) => {
    if (val === bestVal) winners.add(idx);
  });
  return winners;
}

export function computeCompareWinners(
  items: JackettSearchResult[]
): CompareWinners {
  const seeds = findWinnerIndices(
    items.map((item) =>
      Number.isFinite(item.Seeders) ? Number(item.Seeders) : null
    ),
    "max"
  );

  const size = findWinnerIndices(
    items.map((item) => {
      const bytes = parseSizeBytes(item.Size);
      return bytes > 0 ? bytes : null;
    }),
    "min"
  );

  const age = findWinnerIndices(
    items.map((item) => {
      if (!item.PublishDate) return null;
      const ts = Date.parse(item.PublishDate);
      return Number.isNaN(ts) ? null : ts;
    }),
    "max"
  );

  const grabs = findWinnerIndices(
    items.map((item) =>
      item.Grabs !== null && item.Grabs !== undefined && item.Grabs >= 0
        ? item.Grabs
        : null
    ),
    "max"
  );

  // Lower download factor is better; tie-break by higher upload factor
  const volume = findWinnerIndices(
    items.map((item) => {
      const dl = item.DownloadVolumeFactor;
      if (dl === null || dl === undefined) return null;
      const ul = item.UploadVolumeFactor ?? 1;
      return dl * 100 - ul;
    }),
    "min"
  );

  const minRatio = findWinnerIndices(
    items.map((item) =>
      item.MinimumRatio !== null && item.MinimumRatio !== undefined
        ? item.MinimumRatio
        : null
    ),
    "min"
  );

  const minSeedTime = findWinnerIndices(
    items.map((item) =>
      item.MinimumSeedTime !== null && item.MinimumSeedTime !== undefined
        ? item.MinimumSeedTime
        : null
    ),
    "min"
  );

  return { seeds, size, age, grabs, volume, minRatio, minSeedTime };
}

export function formatSeedTimeShort(
  seconds: number | null | undefined
): string {
  if (seconds === null || seconds === undefined || seconds < 0) return "--";
  if (seconds === 0) return "0h";
  const hours = Math.round(seconds / 3600);
  if (hours < 24) return `${hours}h`;
  const days = Math.round((hours / 24) * 10) / 10;
  return `${days}d`;
}
