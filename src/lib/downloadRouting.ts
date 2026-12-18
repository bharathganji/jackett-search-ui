import type { DownloadClientInfo, DownloadSendItem } from "@/lib/api";
import {
  type JackettSearchResult,
  TORZNAB_CATEGORY_GROUPS,
} from "@/types/search";

export interface DownloadRoutingRule {
  category?: string | undefined;
  tags?: string[] | undefined;
  paused?: boolean | null | undefined;
  savePath?: string | undefined;
}

/** Keyed by Torznab parent group ID string (e.g. "2000", "5000"). */
export type ClientRoutingRules = Record<string, DownloadRoutingRule>;

/** Keyed by download client ID. */
export type DownloadRoutingRulesByClient = Record<string, ClientRoutingRules>;

export interface DownloadSendOverride {
  category?: string | undefined;
  tags?: string[] | undefined;
  paused?: boolean | null | undefined;
  savePath?: string | undefined;
}

export interface BatchSendOverride {
  /** Keyed by parent group ID string (e.g. "2000") or "default". */
  groupOverrides?: Record<string, DownloadSendOverride> | undefined;
  /** Optional batch-wide paused override (e.g. "Start all paused for this send"). */
  paused?: boolean | null | undefined;
}

export interface GlobalDownloadDestinationPrefs {
  category: string;
  tags: string[] | null;
  paused: boolean | null;
  savePath: string;
}

export interface DownloadRoutingContext {
  activeClient: DownloadClientInfo;
  prefs: GlobalDownloadDestinationPrefs;
  routingRules: ClientRoutingRules;
}

export interface ResolvedItemDestination {
  parentGroupId: number | null;
  groupKey: string;
  parentGroupLabel: string;
  source: "override" | "rule" | "default";
  category: string | null;
  tags: string[];
  paused: boolean;
  savePath: string | null;
}

export interface BatchRouteGroupSummary {
  groupKey: string;
  parentGroupId: number | null;
  label: string;
  count: number;
  destination: ResolvedItemDestination;
}

export const DEFAULT_ROUTE_GROUP_KEY = "default";

const TORZNAB_PARENT_GROUP_ORDER = new Map<number, number>(
  TORZNAB_CATEGORY_GROUPS.map((group, idx) => [group.id, idx])
);

const TORZNAB_PARENT_GROUP_LABELS = new Map<number, string>(
  TORZNAB_CATEGORY_GROUPS.map((group) => [group.id, group.label])
);

export const VALID_ROUTING_PARENT_KEYS = new Set<string>(
  TORZNAB_CATEGORY_GROUPS.map((group) => String(group.id))
);

/**
 * Maps any Torznab category ID array (including child subcategories like 2045 Movies UHD
 * or 5070 TV Anime) to its standard parent group ID (1000, 2000, 3000, 4000, 5000, 7000, 8000).
 */
export function resolveTorznabParentGroupId(
  categories?: readonly number[] | null
): number | null {
  if (!Array.isArray(categories) || categories.length === 0) return null;
  for (const cat of categories) {
    if (typeof cat !== "number" || !Number.isFinite(cat) || cat < 1000) {
      continue;
    }
    const parentId = Math.floor(cat / 1000) * 1000;
    if (TORZNAB_PARENT_GROUP_LABELS.has(parentId)) {
      return parentId;
    }
  }
  return null;
}

export function getTorznabParentGroupLabel(
  parentGroupId: number | null
): string {
  if (parentGroupId === null) return "Default";
  return TORZNAB_PARENT_GROUP_LABELS.get(parentGroupId) ?? "Default";
}

function normalizeTagList(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return Array.from(
    new Set(
      raw
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    )
  );
}

export function sanitizeRoutingRule(raw: unknown): DownloadRoutingRule | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const category =
    typeof obj.category === "string" ? obj.category.trim() : undefined;
  const savePath =
    typeof obj.savePath === "string" ? obj.savePath.trim() : undefined;
  const tags = normalizeTagList(obj.tags);
  const paused = typeof obj.paused === "boolean" ? obj.paused : null;

  const rule: DownloadRoutingRule = {};
  if (category) rule.category = category;
  if (tags !== undefined) rule.tags = tags;
  if (paused !== null) rule.paused = paused;
  if (savePath) rule.savePath = savePath;

  if (
    rule.category === undefined &&
    rule.tags === undefined &&
    rule.paused === undefined &&
    rule.savePath === undefined
  ) {
    return null;
  }
  return rule;
}

export function sanitizeClientRoutingRules(raw: unknown): ClientRoutingRules {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return {};
  }
  const result: ClientRoutingRules = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_ROUTING_PARENT_KEYS.has(key)) continue;
    const sanitized = sanitizeRoutingRule(value);
    if (sanitized) {
      result[key] = sanitized;
    }
  }
  return result;
}

export function sanitizeRoutingRulesByClient(
  raw: unknown
): DownloadRoutingRulesByClient {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return {};
  }
  const result: DownloadRoutingRulesByClient = {};
  for (const [clientId, value] of Object.entries(
    raw as Record<string, unknown>
  )) {
    const cleanClientId = clientId.trim();
    if (!cleanClientId) continue;
    const rules = sanitizeClientRoutingRules(value);
    if (Object.keys(rules).length > 0) {
      result[cleanClientId] = rules;
    }
  }
  return result;
}

export function countRoutingRules(rules?: ClientRoutingRules | null): number {
  if (!rules) return 0;
  return Object.keys(rules).length;
}

export function hasAnyRoutingRules(
  rulesByClient?: DownloadRoutingRulesByClient | null
): boolean {
  if (!rulesByClient) return false;
  return Object.values(rulesByClient).some(
    (rules) => countRoutingRules(rules) > 0
  );
}

function hasOverrideValue(override?: DownloadSendOverride): boolean {
  if (!override) return false;
  return (
    override.category !== undefined ||
    override.tags !== undefined ||
    (override.paused !== undefined && override.paused !== null) ||
    override.savePath !== undefined
  );
}

/**
 * Resolves the effective display destination for an item (used for UI previews
 * in DetailsFooterActions, BulkActionBar, and SavedTorrentsDrawer).
 */
export function resolveItemDestination(params: {
  result: Pick<JackettSearchResult, "Category">;
  client: DownloadClientInfo;
  prefs: GlobalDownloadDestinationPrefs;
  routingRules?: ClientRoutingRules | undefined;
  override?: DownloadSendOverride | undefined;
}): ResolvedItemDestination {
  const { result, client, prefs, routingRules, override } = params;
  const parentGroupId = resolveTorznabParentGroupId(result.Category);
  const groupKey =
    parentGroupId !== null ? String(parentGroupId) : DEFAULT_ROUTE_GROUP_KEY;
  const parentGroupLabel = getTorznabParentGroupLabel(parentGroupId);
  const rule = parentGroupId !== null ? routingRules?.[groupKey] : undefined;

  const source: "override" | "rule" | "default" = hasOverrideValue(override)
    ? "override"
    : rule
      ? "rule"
      : "default";

  let category: string | null = null;
  if (client.supports_categories) {
    if (override?.category !== undefined) {
      category = override.category.trim() || client.default_category || null;
    } else if (rule?.category) {
      category = rule.category;
    } else if (prefs.category.trim()) {
      category = prefs.category.trim();
    } else {
      category = client.default_category || null;
    }
  }

  let tags: string[] = [];
  if (client.supports_tags) {
    if (override?.tags !== undefined) {
      tags = override.tags;
    } else if (rule?.tags !== undefined) {
      tags = rule.tags;
    } else if (Array.isArray(prefs.tags)) {
      tags = prefs.tags;
    } else {
      tags = client.default_tags ?? [];
    }
  }

  let paused = false;
  if (client.supports_paused) {
    if (override?.paused !== undefined && override.paused !== null) {
      paused = override.paused;
    } else if (rule?.paused !== undefined && rule.paused !== null) {
      paused = rule.paused;
    } else if (prefs.paused !== null) {
      paused = prefs.paused;
    } else {
      paused = client.default_paused;
    }
  }

  let savePath: string | null = null;
  if (client.supports_save_path) {
    if (override?.savePath !== undefined) {
      savePath =
        override.savePath.trim() ||
        (category && client.category_save_paths?.[category]) ||
        client.default_save_path ||
        null;
    } else if (rule?.savePath) {
      savePath = rule.savePath;
    } else if (prefs.savePath.trim()) {
      savePath = prefs.savePath.trim();
    } else {
      savePath =
        (category && client.category_save_paths?.[category]) ||
        client.default_save_path ||
        null;
    }
  }

  return {
    parentGroupId,
    groupKey,
    parentGroupLabel,
    source,
    category,
    tags,
    paused,
    savePath,
  };
}

/**
 * Attaches only explicit per-item overrides (from inline override or Torznab routing rule)
 * onto a DownloadSendItem, respecting client capability flags and preserving explicit
 * `tags: []` and `paused: false`.
 */
export function applyItemDestinationOverrides(params: {
  item: DownloadSendItem;
  result: Pick<JackettSearchResult, "Category">;
  client: DownloadClientInfo;
  routingRules?: ClientRoutingRules | undefined;
  override?: DownloadSendOverride | undefined;
}): DownloadSendItem {
  const { item, result, client, routingRules, override } = params;
  const parentGroupId = resolveTorznabParentGroupId(result.Category);
  const rule =
    parentGroupId !== null ? routingRules?.[String(parentGroupId)] : undefined;

  if (!rule && !hasOverrideValue(override)) {
    return item;
  }

  const next: DownloadSendItem = { ...item };

  if (client.supports_categories) {
    if (override?.category !== undefined) {
      const clean = override.category.trim();
      if (clean) next.category = clean;
    } else if (rule?.category) {
      next.category = rule.category;
    }
  }

  if (client.supports_tags) {
    if (override?.tags !== undefined) {
      next.tags = override.tags;
    } else if (rule?.tags !== undefined) {
      next.tags = rule.tags;
    }
  }

  if (client.supports_paused) {
    if (override?.paused !== undefined && override.paused !== null) {
      next.paused = override.paused;
    } else if (rule?.paused !== undefined && rule.paused !== null) {
      next.paused = rule.paused;
    }
  }

  if (client.supports_save_path) {
    if (override?.savePath !== undefined) {
      const clean = override.savePath.trim();
      if (clean) next.save_path = clean;
    } else if (rule?.savePath) {
      next.save_path = rule.savePath;
    }
  }

  return next;
}

export function resolveBatchItemOverride(
  result: Pick<JackettSearchResult, "Category">,
  batchOverride?: BatchSendOverride
): DownloadSendOverride | undefined {
  if (!batchOverride) return undefined;
  const parentGroupId = resolveTorznabParentGroupId(result.Category);
  const groupKey =
    parentGroupId !== null ? String(parentGroupId) : DEFAULT_ROUTE_GROUP_KEY;
  const groupOverride = batchOverride.groupOverrides?.[groupKey];
  const hasBatchPaused =
    batchOverride.paused !== undefined && batchOverride.paused !== null;

  if (!groupOverride && !hasBatchPaused) return undefined;
  return {
    ...groupOverride,
    ...(hasBatchPaused ? { paused: batchOverride.paused } : {}),
  };
}

export function summarizeBatchRoutes(params: {
  results: readonly Pick<JackettSearchResult, "Category">[];
  client: DownloadClientInfo;
  prefs: GlobalDownloadDestinationPrefs;
  routingRules?: ClientRoutingRules | undefined;
  batchOverride?: BatchSendOverride | undefined;
}): BatchRouteGroupSummary[] {
  const { results, client, prefs, routingRules, batchOverride } = params;
  const grouped = new Map<string, BatchRouteGroupSummary>();

  for (const result of results) {
    const itemOverride = resolveBatchItemOverride(result, batchOverride);
    const destination = resolveItemDestination({
      result,
      client,
      prefs,
      routingRules,
      override: itemOverride,
    });
    const existing = grouped.get(destination.groupKey);
    if (existing) {
      existing.count += 1;
    } else {
      grouped.set(destination.groupKey, {
        groupKey: destination.groupKey,
        parentGroupId: destination.parentGroupId,
        label: destination.parentGroupLabel,
        count: 1,
        destination,
      });
    }
  }

  return Array.from(grouped.values()).sort((a, b) => {
    const orderA =
      a.parentGroupId !== null
        ? (TORZNAB_PARENT_GROUP_ORDER.get(a.parentGroupId) ?? 99)
        : 100;
    const orderB =
      b.parentGroupId !== null
        ? (TORZNAB_PARENT_GROUP_ORDER.get(b.parentGroupId) ?? 99)
        : 100;
    return orderA - orderB;
  });
}
