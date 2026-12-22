import {
  ALL_TORZNAB_CATEGORY_LABELS,
  TORZNAB_CATEGORY_GROUPS,
} from "@/lib/torznabCategories";
import type { Indexer, IndexerTestResponse } from "@/types/indexer";

import { getApiBaseUrl, getApiHeaders, parseApiError } from "./apiClient";
import { fetchWithTimeout } from "./fetchWithTimeout";

export const INDEXER_TEST_TIMEOUT_MS = 25_000;

export interface DynamicCategoryOption {
  id: number;
  label: string;
  indexerCount?: number;
}

export interface DynamicCategoryGroup {
  id: number;
  label: string;
  indexerCount?: number;
  subcategories: DynamicCategoryOption[];
}

const PARENT_GROUP_NAME_TO_ID: Record<string, number> = {
  Console: 1000,
  Movies: 2000,
  Audio: 3000,
  PC: 4000,
  TV: 5000,
  XXX: 6000,
  Books: 7000,
  Other: 8000,
};

const PARENT_GROUP_ORDER = [
  "Movies",
  "TV",
  "Audio",
  "PC",
  "Books",
  "Console",
  "XXX",
  "Other",
];

function inferGroupLabel(id: number, rawGroup?: string): string {
  const trimmed = rawGroup?.trim();
  if (trimmed && trimmed in PARENT_GROUP_NAME_TO_ID) {
    return trimmed;
  }
  if (id >= 1000 && id < 9000) {
    const parentId = Math.floor(id / 1000) * 1000;
    for (const [label, pid] of Object.entries(PARENT_GROUP_NAME_TO_ID)) {
      if (pid === parentId) return label;
    }
  }
  return trimmed || "Other";
}

/**
 * Build dynamic Torznab category groups from configured indexers,
 * preserving indexer support counts and custom 100000+ subcategories.
 * Falls back to static TORZNAB_CATEGORY_GROUPS when no indexer subcategories exist.
 */
export function buildDynamicCategoryGroups(
  indexers: readonly Indexer[] | undefined
): DynamicCategoryGroup[] {
  if (!indexers || indexers.length === 0) {
    return TORZNAB_CATEGORY_GROUPS.map((g) => ({
      id: g.id,
      label: g.label,
      subcategories: g.subcategories.map((s) => ({ id: s.id, label: s.label })),
    }));
  }

  let hasAnySubcategories = false;
  const groupIndexers = new Map<string, Set<string>>();
  const subByGroup = new Map<
    string,
    Map<number, { label: string; indexerIds: Set<string> }>
  >();

  for (const indexer of indexers) {
    const subs = indexer.subcategories;
    if (!Array.isArray(subs) || subs.length === 0) continue;
    hasAnySubcategories = true;

    for (const sub of subs) {
      if (!Number.isInteger(sub.id) || sub.id <= 0) continue;
      const groupLabel = inferGroupLabel(sub.id, sub.group);
      const parentId = PARENT_GROUP_NAME_TO_ID[groupLabel] ?? 8000;

      if (!groupIndexers.has(groupLabel)) {
        groupIndexers.set(groupLabel, new Set());
      }
      groupIndexers.get(groupLabel)!.add(indexer.id);

      // Don't duplicate the parent group itself as a subcategory
      if (sub.id === parentId) continue;

      if (!subByGroup.has(groupLabel)) {
        subByGroup.set(groupLabel, new Map());
      }
      const groupSubs = subByGroup.get(groupLabel)!;
      const existing = groupSubs.get(sub.id);
      if (existing) {
        existing.indexerIds.add(indexer.id);
      } else {
        const cleanLabel =
          sub.name?.trim() ||
          ALL_TORZNAB_CATEGORY_LABELS.get(sub.id) ||
          `Category ${sub.id}`;
        groupSubs.set(sub.id, {
          label: cleanLabel,
          indexerIds: new Set([indexer.id]),
        });
      }
    }
  }

  if (!hasAnySubcategories) {
    return TORZNAB_CATEGORY_GROUPS.map((g) => ({
      id: g.id,
      label: g.label,
      subcategories: g.subcategories.map((s) => ({ id: s.id, label: s.label })),
    }));
  }

  const groupLabels = Array.from(groupIndexers.keys()).sort((a, b) => {
    const ai = PARENT_GROUP_ORDER.indexOf(a);
    const bi = PARENT_GROUP_ORDER.indexOf(b);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a.localeCompare(b);
  });

  return groupLabels.map((groupLabel) => {
    const parentId = PARENT_GROUP_NAME_TO_ID[groupLabel] ?? 8000;
    const rawSubs = subByGroup.get(groupLabel);
    const subcategories: DynamicCategoryOption[] = rawSubs
      ? Array.from(rawSubs.entries())
          .map(([id, info]) => ({
            id,
            label: info.label,
            indexerCount: info.indexerIds.size,
          }))
          .sort((a, b) => {
            // Standard IDs first sorted numerically, then custom 100000+ IDs sorted numerically
            const aCustom = a.id >= 100000 ? 1 : 0;
            const bCustom = b.id >= 100000 ? 1 : 0;
            if (aCustom !== bCustom) return aCustom - bCustom;
            return a.id - b.id;
          })
      : [];

    return {
      id: parentId,
      label: groupLabel,
      indexerCount: groupIndexers.get(groupLabel)?.size ?? 0,
      subcategories,
    };
  });
}

/**
 * Build a combined Map<categoryId, label> from static Torznab categories and
 * dynamic indexer subcategories so active category chips display custom 100000+ labels.
 */
export function buildCategoryLabelMap(
  indexers: readonly Indexer[] | undefined
): Map<number, string> {
  const map = new Map<number, string>(ALL_TORZNAB_CATEGORY_LABELS);
  if (!indexers) return map;
  for (const indexer of indexers) {
    if (!Array.isArray(indexer.subcategories)) continue;
    for (const sub of indexer.subcategories) {
      if (Number.isInteger(sub.id) && sub.id > 0 && sub.name?.trim()) {
        if (!map.has(sub.id)) {
          map.set(sub.id, sub.name.trim());
        }
      }
    }
  }
  return map;
}

/**
 * Probe a single configured indexer via POST /api/indexers/:indexer_id/test.
 */
export async function testIndexer(
  indexerId: string,
  signal?: AbortSignal
): Promise<IndexerTestResponse> {
  const url = `${getApiBaseUrl()}/indexers/${encodeURIComponent(indexerId)}/test`;
  const response = await fetchWithTimeout(url, {
    method: "POST",
    headers: getApiHeaders({
      "Content-Type": "application/json",
      Accept: "application/json",
    }),
    body: JSON.stringify({}),
    signal: signal ?? null,
    timeoutMs: INDEXER_TEST_TIMEOUT_MS,
    timeoutMessage: "Request timed out while testing indexer",
  });

  if (!response.ok) {
    const message = await parseApiError(response);
    throw new Error(message);
  }

  return (await response.json()) as IndexerTestResponse;
}
