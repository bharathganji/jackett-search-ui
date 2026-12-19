import {
  type DownloadRoutingRule,
  type DownloadRoutingRulesByClient,
  sanitizeRoutingRule,
  sanitizeRoutingRulesByClient,
} from "@/lib/downloadRouting";
import {
  DEFAULT_INDEXER_SELECTION,
  isPlainObject,
  sanitizeIndexerSelection,
} from "@/lib/indexerSelectionSanitizer";

export { DEFAULT_INDEXER_SELECTION, isPlainObject, sanitizeIndexerSelection };

export interface DownloadClientPrefs {
  clientId: string;
  category: string;
  paused: boolean | null;
  tags: string[] | null;
  savePath: string;
  routingRules?: DownloadRoutingRulesByClient | undefined;
}

export const DEFAULT_DOWNLOAD_CLIENT_PREFS: DownloadClientPrefs = {
  clientId: "",
  category: "",
  paused: null,
  tags: null,
  savePath: "",
};

export function sanitizeDownloadClientPrefs(raw: unknown): DownloadClientPrefs {
  if (!isPlainObject(raw)) {
    return DEFAULT_DOWNLOAD_CLIENT_PREFS;
  }

  const clientId = typeof raw.clientId === "string" ? raw.clientId : "";
  const category = typeof raw.category === "string" ? raw.category : "";
  const paused = typeof raw.paused === "boolean" ? raw.paused : null;
  const tags = Array.isArray(raw.tags)
    ? Array.from(
        new Set(
          raw.tags
            .filter((item): item is string => typeof item === "string")
            .map((item) => item.trim())
            .filter(Boolean)
        )
      )
    : null;
  const savePath = typeof raw.savePath === "string" ? raw.savePath : "";
  const routingRules = sanitizeRoutingRulesByClient(raw.routingRules);

  return {
    clientId,
    category,
    paused,
    tags,
    savePath,
    ...(Object.keys(routingRules).length > 0 ? { routingRules } : {}),
  };
}

export function updateClientRoutingRule(
  prev: DownloadClientPrefs,
  clientId: string,
  parentGroupId: number,
  rule: DownloadRoutingRule | null
): DownloadClientPrefs {
  const groupKey = String(parentGroupId);
  const sanitized = rule ? sanitizeRoutingRule(rule) : null;
  const allRules = { ...(prev.routingRules ?? {}) };
  const clientRules = { ...(allRules[clientId] ?? {}) };
  if (sanitized) {
    clientRules[groupKey] = sanitized;
  } else {
    delete clientRules[groupKey];
  }
  if (Object.keys(clientRules).length > 0) {
    allRules[clientId] = clientRules;
  } else {
    delete allRules[clientId];
  }
  return { ...prev, routingRules: allRules };
}

export function clearClientRoutingRules(
  prev: DownloadClientPrefs,
  clientId: string
): DownloadClientPrefs {
  const allRules = { ...(prev.routingRules ?? {}) };
  delete allRules[clientId];
  return { ...prev, routingRules: allRules };
}

export function mergeDownloadClientPrefs(
  prev: DownloadClientPrefs,
  incoming: DownloadClientPrefs,
  mode: "merge" | "replace"
): DownloadClientPrefs {
  const clean = sanitizeDownloadClientPrefs(incoming);
  if (mode === "replace") return clean;
  const mergedRules: DownloadRoutingRulesByClient = {
    ...(prev.routingRules ?? {}),
  };
  for (const [cid, clientRules] of Object.entries(clean.routingRules ?? {})) {
    mergedRules[cid] = {
      ...(mergedRules[cid] ?? {}),
      ...clientRules,
    };
  }
  return {
    clientId: clean.clientId || prev.clientId,
    category: clean.category || prev.category,
    paused: clean.paused !== null ? clean.paused : prev.paused,
    tags: clean.tags !== null ? clean.tags : prev.tags,
    savePath: clean.savePath || prev.savePath,
    ...(Object.keys(mergedRules).length > 0
      ? { routingRules: mergedRules }
      : {}),
  };
}
