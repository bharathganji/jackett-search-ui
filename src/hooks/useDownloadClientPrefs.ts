import { useCallback, useMemo } from "react";

import type { DownloadClientInfo } from "@/lib/api";
import type {
  ClientRoutingRules,
  DownloadRoutingRule,
  GlobalDownloadDestinationPrefs,
} from "@/lib/downloadRouting";
import {
  DEFAULT_DOWNLOAD_CLIENT_PREFS,
  type DownloadClientPrefs,
  clearClientRoutingRules,
  mergeDownloadClientPrefs,
  sanitizeDownloadClientPrefs,
  updateClientRoutingRule,
} from "@/lib/storageSanitizers";

import { useLocalStorage } from "./usePersistentState";

const DEFAULT_PREFS = DEFAULT_DOWNLOAD_CLIENT_PREFS;
const EMPTY_CLIENT_RULES: ClientRoutingRules = {};

function resolveActiveClient(
  clients: DownloadClientInfo[],
  preferredId: string | null | undefined,
  defaultClientId: string | null
): DownloadClientInfo | null {
  if (clients.length === 0) return null;
  return (
    (preferredId ? clients.find((c) => c.id === preferredId) : undefined) ??
    (defaultClientId
      ? clients.find((c) => c.id === defaultClientId)
      : undefined) ??
    clients[0] ??
    null
  );
}

export function useDownloadClientPrefs(
  clients: DownloadClientInfo[],
  defaultClientId: string | null
) {
  const [prefs, setPrefs] = useLocalStorage<DownloadClientPrefs>(
    "jackett-download-client-prefs",
    DEFAULT_PREFS,
    { sanitize: sanitizeDownloadClientPrefs }
  );

  const activeClient = useMemo<DownloadClientInfo | null>(
    () => resolveActiveClient(clients, prefs.clientId, defaultClientId),
    [clients, defaultClientId, prefs.clientId]
  );

  const effectivePaused = prefs.paused ?? activeClient?.default_paused ?? false;
  const effectiveTags = useMemo(
    () =>
      Array.isArray(prefs.tags)
        ? prefs.tags
        : (activeClient?.default_tags ?? []),
    [activeClient?.default_tags, prefs.tags]
  );

  const savePath = typeof prefs.savePath === "string" ? prefs.savePath : "";
  const routingRulesByClient = useMemo(
    () => prefs.routingRules ?? {},
    [prefs.routingRules]
  );
  const activeRoutingRules = useMemo<ClientRoutingRules>(
    () =>
      activeClient
        ? (routingRulesByClient[activeClient.id] ?? EMPTY_CLIENT_RULES)
        : EMPTY_CLIENT_RULES,
    [activeClient, routingRulesByClient]
  );

  const setSelectedClientId = useCallback(
    (clientId: string) =>
      setPrefs((prev) => ({
        ...DEFAULT_PREFS,
        clientId,
        routingRules: prev.routingRules ?? {},
      })),
    [setPrefs]
  );
  const setCategory = useCallback(
    (category: string) => setPrefs((p) => ({ ...p, category })),
    [setPrefs]
  );
  const setPaused = useCallback(
    (paused: boolean) => setPrefs((p) => ({ ...p, paused })),
    [setPrefs]
  );
  const setSavePath = useCallback(
    (nextSavePath: string) =>
      setPrefs((p) => ({ ...p, savePath: nextSavePath })),
    [setPrefs]
  );
  const setTags = useCallback(
    (tags: string[]) =>
      setPrefs((p) => ({
        ...p,
        tags: Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean))),
      })),
    [setPrefs]
  );

  const setRoutingRule = useCallback(
    (parentGroupId: number, rule: DownloadRoutingRule | null) => {
      const clientId = activeClient?.id;
      if (!clientId) return;
      setPrefs((prev) =>
        updateClientRoutingRule(prev, clientId, parentGroupId, rule)
      );
    },
    [activeClient?.id, setPrefs]
  );

  const clearRoutingRule = useCallback(
    (parentGroupId: number) => setRoutingRule(parentGroupId, null),
    [setRoutingRule]
  );

  const clearAllRoutingRules = useCallback(() => {
    const clientId = activeClient?.id;
    if (!clientId) return;
    setPrefs((prev) => clearClientRoutingRules(prev, clientId));
  }, [activeClient?.id, setPrefs]);

  const importDownloadClientPrefs = useCallback(
    (incoming: DownloadClientPrefs, mode: "merge" | "replace") => {
      setPrefs((prev) => mergeDownloadClientPrefs(prev, incoming, mode));
    },
    [setPrefs]
  );

  const destinationPrefs = useMemo<GlobalDownloadDestinationPrefs>(
    () => ({
      category: prefs.category,
      paused: prefs.paused,
      tags: prefs.tags,
      savePath,
    }),
    [prefs.category, prefs.paused, prefs.tags, savePath]
  );

  return {
    prefs,
    activeClient,
    effectivePaused,
    effectiveTags,
    savePath,
    routingRulesByClient,
    activeRoutingRules,
    destinationPrefs,
    setSelectedClientId,
    setCategory,
    setPaused,
    setSavePath,
    setTags,
    setRoutingRule,
    clearRoutingRule,
    clearAllRoutingRules,
    importDownloadClientPrefs,
  };
}
