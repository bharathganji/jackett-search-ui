import type { JackettSearchResult } from "@/types/search";

import {
  type QualityProfile,
  type QualitySizeBandRule,
  prepareQualityProfileTerms,
  scoreResultForQualityProfile,
} from "./qualityProfiles";
import { parseSizeBytes } from "./searchUtils";
import { BYTES_PER_GB } from "./sizeUtils";

export interface CompareWinners {
  profileScore: Set<number>;
  seeds: Set<number>;
  size: Set<number>;
  age: Set<number>;
  grabs: Set<number>;
  volume: Set<number>;
  minRatio: Set<number>;
  minSeedTime: Set<number>;
}

function matchesSizeBand(sizeGb: number, band: QualitySizeBandRule): boolean {
  if (band.minGb !== undefined) {
    if (band.minExclusive ? sizeGb <= band.minGb : sizeGb < band.minGb) {
      return false;
    }
  }
  if (band.maxGb !== undefined && sizeGb > band.maxGb) {
    return false;
  }
  return true;
}

function getSizeBandWeight(
  bytes: number,
  sizeBands: readonly QualitySizeBandRule[]
): number {
  const sizeGb = bytes / BYTES_PER_GB;
  for (const band of sizeBands) {
    if (matchesSizeBand(sizeGb, band)) {
      return band.weight;
    }
  }
  return 0;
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
  items: JackettSearchResult[],
  activeProfile?: QualityProfile | null
): CompareWinners {
  const profileScore = activeProfile
    ? (() => {
        const prepared = prepareQualityProfileTerms(activeProfile);
        return findWinnerIndices(
          items.map((item) =>
            Math.round(
              scoreResultForQualityProfile(item, activeProfile, prepared) * 10
            )
          ),
          "max"
        );
      })()
    : new Set<number>();

  const seeds = findWinnerIndices(
    items.map((item) =>
      Number.isFinite(item.Seeders) ? Number(item.Seeders) : null
    ),
    "max"
  );

  const hasProfileSizeBands = Boolean(
    activeProfile && activeProfile.weights.sizeBands.length > 0
  );
  const size = hasProfileSizeBands
    ? findWinnerIndices(
        items.map((item) => {
          const bytes = parseSizeBytes(item.Size);
          return bytes > 0
            ? getSizeBandWeight(bytes, activeProfile!.weights.sizeBands)
            : null;
        }),
        "max"
      )
    : findWinnerIndices(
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

  return {
    profileScore,
    seeds,
    size,
    age,
    grabs,
    volume,
    minRatio,
    minSeedTime,
  };
}

export function allValuesEqual(values: readonly string[]): boolean {
  if (values.length <= 1) return true;
  const first = values[0];
  return values.every((v) => v === first);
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
