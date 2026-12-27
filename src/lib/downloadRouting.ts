import type { DownloadClientInfo, DownloadSendItem } from "@/lib/api";
import { TORZNAB_CATEGORY_GROUPS } from "@/lib/torznabCategories";
import type { JackettSearchResult } from "@/types/search";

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
  unwantedFileIndices?: number[] | undefined;
  sequentialDownload?: boolean | null | undefined;
  firstLastPiecePrio?: boolean | null | undefined;
  ratioLimit?: number | null | undefined;
  seedingTimeLimit?: number | null | undefined;
  downloadLimit?: number | null | undefined;
  uploadLimit?: number | null | undefined;
}

export interface BatchSendOverride {
  /** Keyed by parent group ID string (e.g. "2000") or "default". */
  groupOverrides?: Record<string, DownloadSendOverride> | undefined;
  /** Optional batch-wide paused override (e.g. "Start all paused for this send"). */
  paused?: boolean | null | undefined;
  /** Optional batch-wide sequential download override (non-Transmission clients). */
  sequentialDownload?: boolean | null | undefined;
  /** Optional batch-wide first/last piece priority override (non-Transmission clients). */
  firstLastPiecePrio?: boolean | null | undefined;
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

type ResolvedWireDestination = Pick<
  DownloadSendItem,
  | "category"
  | "tags"
  | "paused"
  | "save_path"
  | "sequential_download"
  | "first_last_piece_prio"
  | "ratio_limit"
  | "seeding_time_limit"
  | "download_limit"
  | "upload_limit"
>;

export interface ResolvedItemDestination {
  parentGroupId: number | null;
  groupKey: string;
  parentGroupLabel: string;
  source: "override" | "rule" | "default";
  category: string | null;
  tags: string[];
  paused: boolean;
  savePath: string | null;
  sequentialDownload: boolean;
  firstLastPiecePrio: boolean;
  ratioLimit: number | null;
  seedingTimeLimit: number | null;
  downloadLimit: number | null;
  uploadLimit: number | null;
  wire: ResolvedWireDestination;
}

const EMPTY_DESTINATION_PREFS: GlobalDownloadDestinationPrefs = {
  category: "",
  tags: null,
  paused: null,
  savePath: "",
};

export interface BatchRouteGroupSummary {
  groupKey: string;
  parentGroupId: number | null;
  label: string;
  count: number;
  totalBytes: number;
  destination: ResolvedItemDestination;
}

const DEFAULT_ROUTE_GROUP_KEY = "default";

const TORZNAB_PARENT_GROUP_ORDER = new Map<number, number>(
  TORZNAB_CATEGORY_GROUPS.map((group, idx) => [group.id, idx])
);

const TORZNAB_PARENT_GROUP_LABELS = new Map<number, string>(
  TORZNAB_CATEGORY_GROUPS.map((group) => [group.id, group.label])
);

export {
  countRoutingRules,
  hasAnyRoutingRules,
  sanitizeRoutingRule,
  sanitizeRoutingRulesByClient,
} from "./downloadRoutingSanitize";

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

function getTorznabParentGroupLabel(parentGroupId: number | null): string {
  if (parentGroupId === null) return "Default";
  return TORZNAB_PARENT_GROUP_LABELS.get(parentGroupId) ?? "Default";
}

function hasOverrideValue(override?: DownloadSendOverride): boolean {
  if (!override) return false;
  return (
    override.category !== undefined ||
    override.tags !== undefined ||
    (override.paused !== undefined && override.paused !== null) ||
    override.savePath !== undefined ||
    override.sequentialDownload === true ||
    override.firstLastPiecePrio === true ||
    (typeof override.ratioLimit === "number" &&
      Number.isFinite(override.ratioLimit)) ||
    (typeof override.seedingTimeLimit === "number" &&
      Number.isFinite(override.seedingTimeLimit)) ||
    (typeof override.downloadLimit === "number" &&
      Number.isFinite(override.downloadLimit)) ||
    (typeof override.uploadLimit === "number" &&
      Number.isFinite(override.uploadLimit))
  );
}

function resolveCategoryField(
  client: DownloadClientInfo,
  prefs: GlobalDownloadDestinationPrefs,
  rule: DownloadRoutingRule | undefined,
  override: DownloadSendOverride | undefined,
  wire: ResolvedWireDestination
): string | null {
  if (!client.supports_categories) return null;
  if (override?.category !== undefined) {
    const clean = override.category.trim();
    if (clean) wire.category = clean;
    return clean || client.default_category || null;
  }
  if (rule?.category) {
    const clean = rule.category.trim();
    if (clean) wire.category = clean;
    return clean || client.default_category || null;
  }
  if (prefs.category.trim()) {
    const clean = prefs.category.trim();
    wire.category = clean;
    return clean;
  }
  return client.default_category || null;
}

function resolveTagsField(
  client: DownloadClientInfo,
  prefs: GlobalDownloadDestinationPrefs,
  rule: DownloadRoutingRule | undefined,
  override: DownloadSendOverride | undefined,
  wire: ResolvedWireDestination
): string[] {
  if (!client.supports_tags) return [];
  if (override?.tags !== undefined) {
    wire.tags = override.tags;
    return override.tags;
  }
  if (rule?.tags !== undefined) {
    wire.tags = rule.tags;
    return rule.tags;
  }
  if (Array.isArray(prefs.tags)) {
    wire.tags = prefs.tags;
    return prefs.tags;
  }
  return client.default_tags ?? [];
}

function resolvePausedField(
  client: DownloadClientInfo,
  prefs: GlobalDownloadDestinationPrefs,
  rule: DownloadRoutingRule | undefined,
  override: DownloadSendOverride | undefined,
  wire: ResolvedWireDestination
): boolean {
  if (!client.supports_paused) return false;
  if (override?.paused !== undefined && override.paused !== null) {
    wire.paused = override.paused;
    return override.paused;
  }
  if (rule?.paused !== undefined && rule.paused !== null) {
    wire.paused = rule.paused;
    return rule.paused;
  }
  if (prefs.paused !== null) {
    wire.paused = prefs.paused;
    return prefs.paused;
  }
  return client.default_paused;
}

function resolveSavePathFallback(
  client: DownloadClientInfo,
  category: string | null
): string | null {
  return (
    (category && client.category_save_paths?.[category]) ||
    client.default_save_path ||
    null
  );
}

function resolveSavePathField(
  client: DownloadClientInfo,
  prefs: GlobalDownloadDestinationPrefs,
  rule: DownloadRoutingRule | undefined,
  override: DownloadSendOverride | undefined,
  category: string | null,
  wire: ResolvedWireDestination
): string | null {
  if (!client.supports_save_path) return null;
  if (override?.savePath !== undefined) {
    const clean = override.savePath.trim();
    if (clean) wire.save_path = clean;
    return clean || resolveSavePathFallback(client, category);
  }
  if (rule?.savePath) {
    const clean = rule.savePath.trim();
    if (clean) wire.save_path = clean;
    return clean || resolveSavePathFallback(client, category);
  }
  if (prefs.savePath.trim()) {
    const clean = prefs.savePath.trim();
    wire.save_path = clean;
    return clean;
  }
  return resolveSavePathFallback(client, category);
}

function parseFiniteLimit(
  value: number | null | undefined,
  truncate: boolean
): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return truncate ? Math.trunc(value) : value;
}

function resolveAdvancedOverrides(
  client: DownloadClientInfo,
  override: DownloadSendOverride | undefined,
  wire: ResolvedWireDestination
) {
  let sequentialDownload = false;
  let firstLastPiecePrio = false;
  if (client.type !== "transmission") {
    if (override?.sequentialDownload === true) {
      sequentialDownload = true;
      wire.sequential_download = true;
    }
    if (override?.firstLastPiecePrio === true) {
      firstLastPiecePrio = true;
      wire.first_last_piece_prio = true;
    }
  }

  const ratioLimit = parseFiniteLimit(override?.ratioLimit, false);
  if (ratioLimit !== null) wire.ratio_limit = ratioLimit;

  const seedingTimeLimit = parseFiniteLimit(override?.seedingTimeLimit, true);
  if (seedingTimeLimit !== null) wire.seeding_time_limit = seedingTimeLimit;

  const downloadLimit = parseFiniteLimit(override?.downloadLimit, true);
  if (downloadLimit !== null) wire.download_limit = downloadLimit;

  const uploadLimit = parseFiniteLimit(override?.uploadLimit, true);
  if (uploadLimit !== null) wire.upload_limit = uploadLimit;

  return {
    sequentialDownload,
    firstLastPiecePrio,
    ratioLimit,
    seedingTimeLimit,
    downloadLimit,
    uploadLimit,
  };
}

/**
 * Resolves both the effective display destination (for UI previews) and the
 * explicit wire payload fields (for DownloadSendItem) using strict precedence:
 * explicit per-item override > matching Torznab routing rule > global prefs > client default.
 *
 * Explicit empty overrides (`category: ""` or `savePath: ""`) omit the wire field
 * so the backend falls back to client defaults rather than global preferences.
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

  const wire: ResolvedWireDestination = {};
  const category = resolveCategoryField(client, prefs, rule, override, wire);
  const tags = resolveTagsField(client, prefs, rule, override, wire);
  const paused = resolvePausedField(client, prefs, rule, override, wire);
  const savePath = resolveSavePathField(
    client,
    prefs,
    rule,
    override,
    category,
    wire
  );
  const advanced = resolveAdvancedOverrides(client, override, wire);

  return {
    parentGroupId,
    groupKey,
    parentGroupLabel,
    source,
    category,
    tags,
    paused,
    savePath,
    ...advanced,
    wire,
  };
}

/**
 * Attaches resolved per-item wire destination fields (from override, routing rule,
 * or global preferences) onto a DownloadSendItem using the shared resolver.
 */
export function applyItemDestinationOverrides(params: {
  item: DownloadSendItem;
  result: Pick<JackettSearchResult, "Category">;
  client: DownloadClientInfo;
  prefs?: GlobalDownloadDestinationPrefs | undefined;
  routingRules?: ClientRoutingRules | undefined;
  override?: DownloadSendOverride | undefined;
}): DownloadSendItem {
  const { item, result, client, prefs, routingRules, override } = params;
  const { wire } = resolveItemDestination({
    result,
    client,
    prefs: prefs ?? EMPTY_DESTINATION_PREFS,
    routingRules,
    override,
  });

  const unwanted =
    override?.unwantedFileIndices && override.unwantedFileIndices.length > 0
      ? override.unwantedFileIndices
      : undefined;

  if (Object.keys(wire).length === 0 && !unwanted) {
    return item;
  }

  return {
    ...item,
    ...wire,
    ...(unwanted ? { unwanted_file_indices: unwanted } : {}),
  };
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
  const hasBatchSeq = batchOverride.sequentialDownload === true;
  const hasBatchFirstLast = batchOverride.firstLastPiecePrio === true;

  if (!groupOverride && !hasBatchPaused && !hasBatchSeq && !hasBatchFirstLast) {
    return undefined;
  }
  return {
    ...groupOverride,
    ...(hasBatchPaused ? { paused: batchOverride.paused } : {}),
    ...(hasBatchSeq ? { sequentialDownload: true } : {}),
    ...(hasBatchFirstLast ? { firstLastPiecePrio: true } : {}),
  };
}

export function summarizeBatchRoutes(params: {
  results: readonly (Pick<JackettSearchResult, "Category"> & {
    Size?: string | number | undefined;
  })[];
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
    const rawSize =
      typeof result.Size === "number"
        ? result.Size
        : typeof result.Size === "string"
          ? Number(result.Size)
          : NaN;
    const itemBytes = Number.isFinite(rawSize) && rawSize > 0 ? rawSize : 0;
    const existing = grouped.get(destination.groupKey);
    if (existing) {
      existing.count += 1;
      existing.totalBytes += itemBytes;
    } else {
      grouped.set(destination.groupKey, {
        groupKey: destination.groupKey,
        parentGroupId: destination.parentGroupId,
        label: destination.parentGroupLabel,
        count: 1,
        totalBytes: itemBytes,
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
