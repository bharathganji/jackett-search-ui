import { getParsedRelease } from "@/lib/releaseParser";
import { getRowId } from "@/lib/resultNormalizer";
import { parseSizeBytes } from "@/lib/sizeUtils";
import type { JackettSearchResult } from "@/types/search";

export type QualityTierId = "2160p" | "1080p" | "720p" | "other";

const QUALITY_TIER_ORDER: readonly QualityTierId[] = [
  "2160p",
  "1080p",
  "720p",
  "other",
];

const QUALITY_TIER_LABELS: Record<QualityTierId, string> = {
  "2160p": "2160p / 4K",
  "1080p": "1080p Full HD",
  "720p": "720p HD",
  other: "SD / Other",
};

export const GROUP_BY_QUALITY_STORAGE_KEY = "jackett_group_by_quality";

export interface QualityTierHeaderRow {
  kind: "tier-header";
  key: string;
  tier: QualityTierId;
  label: string;
  count: number;
  topSeeders: number;
  minBytes: number | null;
  maxBytes: number | null;
  collapsed: boolean;
}

export interface QualityTierResultRow {
  kind: "result";
  key: string;
  tier: QualityTierId;
  result: JackettSearchResult;
  resultIndex: number;
  rowId: string;
}

export type GroupedDisplayRow = QualityTierHeaderRow | QualityTierResultRow;

export function formatTierSizeRange(
  minBytes: number | null,
  maxBytes: number | null
): string | null {
  if (minBytes === null || maxBytes === null) return null;
  const fmt = (b: number): string => {
    if (b >= 1024 ** 3) return `${(b / 1024 ** 3).toFixed(2)} GB`;
    if (b >= 1024 ** 2) return `${(b / 1024 ** 2).toFixed(1)} MB`;
    if (b >= 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${Math.round(b)} B`;
  };
  return minBytes === maxBytes
    ? fmt(minBytes)
    : `${fmt(minBytes)} – ${fmt(maxBytes)}`;
}

export function getResultQualityTier(
  result: JackettSearchResult
): QualityTierId {
  const quality = getParsedRelease(result).resolution;
  if (quality === "2160p") return "2160p";
  if (quality === "1080p") return "1080p";
  if (quality === "720p") return "720p";
  return "other";
}

export function buildQualityTierDisplay(
  sortedResults: readonly JackettSearchResult[],
  collapsedTiers: ReadonlySet<QualityTierId>
): {
  displayRows: GroupedDisplayRow[];
  visibleResults: JackettSearchResult[];
} {
  const buckets: Record<QualityTierId, JackettSearchResult[]> = {
    "2160p": [],
    "1080p": [],
    "720p": [],
    other: [],
  };

  for (const result of sortedResults) {
    buckets[getResultQualityTier(result)].push(result);
  }

  const displayRows: GroupedDisplayRow[] = [];
  const visibleResults: JackettSearchResult[] = [];

  for (const tier of QUALITY_TIER_ORDER) {
    const items = buckets[tier];
    if (items.length === 0) continue;

    let topSeeders = 0;
    let minBytes: number | null = null;
    let maxBytes: number | null = null;
    for (const item of items) {
      if (item.Seeders > topSeeders) topSeeders = item.Seeders;
      const bytes = parseSizeBytes(item.Size);
      if (bytes > 0) {
        if (minBytes === null || bytes < minBytes) minBytes = bytes;
        if (maxBytes === null || bytes > maxBytes) maxBytes = bytes;
      }
    }

    const collapsed = collapsedTiers.has(tier);
    displayRows.push({
      kind: "tier-header",
      key: `tier-header:${tier}`,
      tier,
      label: QUALITY_TIER_LABELS[tier],
      count: items.length,
      topSeeders,
      minBytes,
      maxBytes,
      collapsed,
    });

    if (!collapsed) {
      for (const result of items) {
        const resultIndex = visibleResults.length;
        const rowId = getRowId(result);
        visibleResults.push(result);
        displayRows.push({
          kind: "result",
          key: rowId,
          tier,
          result,
          resultIndex,
          rowId,
        });
      }
    }
  }

  return { displayRows, visibleResults };
}
