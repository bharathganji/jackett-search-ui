import { TORZNAB_CATEGORY_GROUPS } from "@/lib/torznabCategories";

import type {
  ClientRoutingRules,
  DownloadRoutingRule,
  DownloadRoutingRulesByClient,
} from "./downloadRouting";

const VALID_ROUTING_PARENT_KEYS = new Set<string>(
  TORZNAB_CATEGORY_GROUPS.map((group) => String(group.id))
);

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
