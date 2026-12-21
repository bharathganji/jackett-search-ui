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

export type ResolvedWireDestination = Pick<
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

export const DEFAULT_ROUTE_GROUP_KEY = "default";

const TORZNAB_PARENT_GROUP_ORDER = new Map<number, number>(
  TORZNAB_CATEGORY_GROUPS.map((group, idx) => [group.id, idx])
);

const TORZNAB_PARENT_GROUP_LABELS = new Map<number, string>(
  TORZNAB_CATEGORY_GROUPS.map((group) => [group.id, group.label])
);

export {
  countRoutingRules,
  hasAnyRoutingRules,
  sanitizeClientRoutingRules,
  sanitizeRoutingRule,
  sanitizeRoutingRulesByClient,
  VALID_ROUTING_PARENT_KEYS,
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

export function getTorznabParentGroupLabel(
  parentGroupId: number | null
): string {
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

  let category: string | null = null;
  if (client.supports_categories) {
    if (override?.category !== undefined) {
      const clean = override.category.trim();
      category = clean || client.default_category || null;
      if (clean) wire.category = clean;
    } else if (rule?.category) {
      const clean = rule.category.trim();
      category = clean || client.default_category || null;
      if (clean) wire.category = clean;
    } else if (prefs.category.trim()) {
      const clean = prefs.category.trim();
      category = clean;
      wire.category = clean;
    } else {
      category = client.default_category || null;
    }
  }

  let tags: string[] = [];
  if (client.supports_tags) {
    if (override?.tags !== undefined) {
      tags = override.tags;
      wire.tags = override.tags;
    } else if (rule?.tags !== undefined) {
      tags = rule.tags;
      wire.tags = rule.tags;
    } else if (Array.isArray(prefs.tags)) {
      tags = prefs.tags;
      wire.tags = prefs.tags;
    } else {
      tags = client.default_tags ?? [];
    }
  }

  let paused = false;
  if (client.supports_paused) {
    if (override?.paused !== undefined && override.paused !== null) {
      paused = override.paused;
      wire.paused = override.paused;
    } else if (rule?.paused !== undefined && rule.paused !== null) {
      paused = rule.paused;
      wire.paused = rule.paused;
    } else if (prefs.paused !== null) {
      paused = prefs.paused;
      wire.paused = prefs.paused;
    } else {
      paused = client.default_paused;
    }
  }

  let savePath: string | null = null;
  if (client.supports_save_path) {
    if (override?.savePath !== undefined) {
      const clean = override.savePath.trim();
      savePath =
        clean ||
        (category && client.category_save_paths?.[category]) ||
        client.default_save_path ||
        null;
      if (clean) wire.save_path = clean;
    } else if (rule?.savePath) {
      const clean = rule.savePath.trim();
      savePath =
        clean ||
        (category && client.category_save_paths?.[category]) ||
        client.default_save_path ||
        null;
      if (clean) wire.save_path = clean;
    } else if (prefs.savePath.trim()) {
      const clean = prefs.savePath.trim();
      savePath = clean;
      wire.save_path = clean;
    } else {
      savePath =
        (category && client.category_save_paths?.[category]) ||
        client.default_save_path ||
        null;
    }
  }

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

  let ratioLimit: number | null = null;
  if (
    typeof override?.ratioLimit === "number" &&
    Number.isFinite(override.ratioLimit)
  ) {
    ratioLimit = override.ratioLimit;
    wire.ratio_limit = override.ratioLimit;
  }

  let seedingTimeLimit: number | null = null;
  if (
    typeof override?.seedingTimeLimit === "number" &&
    Number.isFinite(override.seedingTimeLimit)
  ) {
    seedingTimeLimit = Math.trunc(override.seedingTimeLimit);
    wire.seeding_time_limit = seedingTimeLimit;
  }

  let downloadLimit: number | null = null;
  if (
    typeof override?.downloadLimit === "number" &&
    Number.isFinite(override.downloadLimit)
  ) {
    downloadLimit = Math.trunc(override.downloadLimit);
    wire.download_limit = downloadLimit;
  }

  let uploadLimit: number | null = null;
  if (
    typeof override?.uploadLimit === "number" &&
    Number.isFinite(override.uploadLimit)
  ) {
    uploadLimit = Math.trunc(override.uploadLimit);
    wire.upload_limit = uploadLimit;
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
    sequentialDownload,
    firstLastPiecePrio,
    ratioLimit,
    seedingTimeLimit,
    downloadLimit,
    uploadLimit,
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
