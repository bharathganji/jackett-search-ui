import { useMemo } from "react";

import {
  type DownloadClientsStatus,
  useDownloadClientDiscovery,
} from "./useDownloadClientDiscovery";
import { useDownloadClientPrefs } from "./useDownloadClientPrefs";
import { useDownloadTorrentSender } from "./useDownloadTorrentSender";

export type { DownloadClientsStatus };

interface UseDownloadClientsOptions {
  liveInfoHashes?: ReadonlySet<string> | undefined;
  onAfterSend?: (() => void) | undefined;
}

export function useDownloadClients(options?: UseDownloadClientsOptions) {
  const {
    clients,
    defaultClientId,
    loading,
    refreshing,
    error,
    status,
    refreshClients,
  } = useDownloadClientDiscovery();

  const {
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
  } = useDownloadClientPrefs(clients, defaultClientId);

  const { sendingKeys, sentKeys, batchSending, sendSingle, sendBatch } =
    useDownloadTorrentSender({
      activeClient,
      destinationPrefs,
      activeRoutingRules,
      liveInfoHashes: options?.liveInfoHashes,
      onAfterSend: options?.onAfterSend,
    });

  const hasRemoteClient = clients.length > 0 && activeClient !== null;
  const selectedClientId = activeClient?.id ?? "";

  return useMemo(
    () => ({
      clients,
      activeClient,
      hasRemoteClient,
      loading,
      refreshing,
      error,
      status,
      refreshClients,
      persistedClientId: prefs.clientId,
      selectedClientId,
      setSelectedClientId,
      category: prefs.category,
      setCategory,
      paused: effectivePaused,
      setPaused,
      tags: effectiveTags,
      setTags,
      savePath,
      setSavePath,
      downloadClientPrefs: prefs,
      routingRulesByClient,
      activeRoutingRules,
      setRoutingRule,
      clearRoutingRule,
      clearAllRoutingRules,
      importDownloadClientPrefs,
      sendingKeys,
      sentKeys,
      batchSending,
      sendSingle,
      sendBatch,
    }),
    [
      activeClient,
      activeRoutingRules,
      batchSending,
      clearAllRoutingRules,
      clearRoutingRule,
      clients,
      effectivePaused,
      effectiveTags,
      error,
      hasRemoteClient,
      importDownloadClientPrefs,
      loading,
      prefs,
      refreshClients,
      refreshing,
      routingRulesByClient,
      savePath,
      selectedClientId,
      sendBatch,
      sendSingle,
      sendingKeys,
      sentKeys,
      setCategory,
      setPaused,
      setRoutingRule,
      setSavePath,
      setSelectedClientId,
      setTags,
      status,
    ]
  );
}
