import { useCallback, useEffect, useRef, useState } from "react";

import { type DownloadClientInfo, fetchDownloadClients } from "@/lib/api";

export type DownloadClientsStatus =
  "loading" | "ready" | "unconfigured" | "error";

export const INITIAL_DISCOVERY_RETRY_DELAY_MS = 2_000;
export const MAX_DISCOVERY_RETRY_DELAY_MS = 30_000;
export const MAX_DISCOVERY_RETRIES = 5;

export function getDiscoveryRetryDelayMs(failureCount: number): number {
  const exponent = Math.max(0, failureCount - 1);
  return Math.min(
    MAX_DISCOVERY_RETRY_DELAY_MS,
    INITIAL_DISCOVERY_RETRY_DELAY_MS * 2 ** exponent
  );
}

export function useDownloadClientDiscovery() {
  const [clients, setClients] = useState<DownloadClientInfo[]>([]);
  const [defaultClientId, setDefaultClientId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<DownloadClientsStatus>("loading");

  const mountedRef = useRef(true);
  const clientsControllerRef = useRef<AbortController | null>(null);
  const hasLoadedClientsRef = useRef(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryCountRef = useRef(0);
  const pendingVisibilityRetryRef = useRef(false);
  const loadClientsRef = useRef<
    ((isRefresh: boolean) => Promise<boolean>) | null
  >(null);

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current !== null) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const scheduleRetry = useCallback(() => {
    clearRetryTimer();
    if (!mountedRef.current || hasLoadedClientsRef.current) return;
    if (retryCountRef.current >= MAX_DISCOVERY_RETRIES) return;

    retryCountRef.current += 1;

    if (typeof document !== "undefined" && document.hidden) {
      pendingVisibilityRetryRef.current = true;
      return;
    }

    const delayMs = getDiscoveryRetryDelayMs(retryCountRef.current);
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null;
      if (!mountedRef.current || hasLoadedClientsRef.current) return;
      if (typeof document !== "undefined" && document.hidden) {
        pendingVisibilityRetryRef.current = true;
        return;
      }
      void loadClientsRef.current?.(false);
    }, delayMs);
  }, [clearRetryTimer]);

  const loadClients = useCallback(
    async (isRefresh: boolean) => {
      clientsControllerRef.current?.abort();
      const controller = new AbortController();
      clientsControllerRef.current = controller;
      if (isRefresh) setRefreshing(true);

      try {
        const res = await fetchDownloadClients(controller.signal);
        if (!mountedRef.current || controller.signal.aborted) return false;

        if (res.status === "ok") {
          clearRetryTimer();
          pendingVisibilityRetryRef.current = false;
          retryCountRef.current = 0;
          hasLoadedClientsRef.current = res.clients.length > 0;
          setClients(res.clients);
          setDefaultClientId(res.default_client_id ?? null);
          setError(null);
          setStatus(res.clients.length > 0 ? "ready" : "unconfigured");
          return true;
        }
        if (res.status === "unconfigured") {
          clearRetryTimer();
          pendingVisibilityRetryRef.current = false;
          retryCountRef.current = 0;
          hasLoadedClientsRef.current = false;
          setClients([]);
          setDefaultClientId(null);
          setError(null);
          setStatus("unconfigured");
          return true;
        }

        setError(res.error);
        if (hasLoadedClientsRef.current) {
          setStatus("ready");
        } else {
          setStatus("error");
          scheduleRetry();
        }
        return false;
      } catch (err) {
        if (!mountedRef.current || controller.signal.aborted) return false;
        setError(
          err instanceof Error && err.message
            ? err.message
            : "Failed to load download clients"
        );
        if (hasLoadedClientsRef.current) {
          setStatus("ready");
        } else {
          setStatus("error");
          scheduleRetry();
        }
        return false;
      } finally {
        if (mountedRef.current && clientsControllerRef.current === controller) {
          clientsControllerRef.current = null;
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [clearRetryTimer, scheduleRetry]
  );

  loadClientsRef.current = loadClients;

  useEffect(() => {
    mountedRef.current = true;
    void loadClients(false);

    const handleVisibilityChange = () => {
      if (typeof document === "undefined") return;
      if (document.hidden) {
        if (retryTimerRef.current !== null) {
          clearRetryTimer();
          pendingVisibilityRetryRef.current = true;
        }
        return;
      }
      if (
        pendingVisibilityRetryRef.current &&
        mountedRef.current &&
        !hasLoadedClientsRef.current
      ) {
        pendingVisibilityRetryRef.current = false;
        void loadClientsRef.current?.(false);
      }
    };

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    return () => {
      mountedRef.current = false;
      clientsControllerRef.current?.abort();
      clientsControllerRef.current = null;
      clearRetryTimer();
      pendingVisibilityRetryRef.current = false;
      if (typeof document !== "undefined") {
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange
        );
      }
    };
  }, [clearRetryTimer, loadClients]);

  const refreshClients = useCallback(() => {
    clearRetryTimer();
    pendingVisibilityRetryRef.current = false;
    retryCountRef.current = 0;
    return loadClients(true);
  }, [clearRetryTimer, loadClients]);

  return {
    clients,
    defaultClientId,
    loading,
    refreshing,
    error,
    status,
    refreshClients,
  };
}
