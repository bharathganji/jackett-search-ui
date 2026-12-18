import { useCallback, useEffect, useRef, useState } from "react";

import { getApiBaseUrl, getApiHeaders, parseApiError } from "../lib/api";
import type {
  Indexer,
  IndexerTestResponse,
  IndexersResponse,
} from "../types/indexer";

const INDEXERS_TIMEOUT_MS = 15_000;

export interface IndexerHealthOverride {
  circuit_state?: Indexer["circuit_state"];
  cooldown_remaining_s?: Indexer["cooldown_remaining_s"];
  consecutive_failures?: Indexer["consecutive_failures"];
  last_error?: Indexer["last_error"];
}

export function useIndexers() {
  const [indexers, setIndexers] = useState<Indexer[]>([]);
  const [healthOverrides, setHealthOverrides] = useState<
    Record<string, IndexerHealthOverride>
  >({});
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef<number>(0);
  const unmountedRef = useRef(false);

  const fetchIndexers = useCallback(async (refresh = false) => {
    // Cancel any in-flight request to avoid overlapping race conditions
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const requestId = ++requestIdRef.current;

    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, INDEXERS_TIMEOUT_MS);

    setLoading(true);
    setError(null);

    try {
      const baseUrl = getApiBaseUrl();
      const url = `${baseUrl}/indexers${refresh ? "?refresh=true" : ""}`;
      const response = await fetch(url, {
        headers: getApiHeaders(),
        signal: controller.signal,
      });

      if (!response.ok) {
        const message = await parseApiError(response);
        throw new Error(message);
      }

      const data: IndexersResponse = await response.json();
      if (requestId === requestIdRef.current && !unmountedRef.current) {
        setIndexers(data.indexers || []);
        setHealthOverrides({});
      }
    } catch (err) {
      if (requestId !== requestIdRef.current || unmountedRef.current) {
        return;
      }

      if (err instanceof Error && err.name === "AbortError") {
        if (timedOut) {
          setError("Request timed out while loading indexers");
        }
        return;
      }

      const errorMessage =
        err instanceof Error ? err.message : "Failed to fetch indexers";
      setError(errorMessage);
      console.error("Error fetching indexers:", err);
    } finally {
      clearTimeout(timeoutId);
      if (requestId === requestIdRef.current && !unmountedRef.current) {
        setLoading(false);
        setHasLoaded(true);
      }
    }
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    fetchIndexers(false);
    return () => {
      unmountedRef.current = true;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, [fetchIndexers]);

  const updateIndexerFromTest = useCallback((result: IndexerTestResponse) => {
    setHealthOverrides((prev) => ({
      ...prev,
      [result.id]: {
        circuit_state: result.circuit_state,
        cooldown_remaining_s: result.cooldown_remaining_s,
        consecutive_failures: result.consecutive_failures,
        last_error: result.status === "ok" ? null : result.error,
      },
    }));
  }, []);

  return {
    indexers,
    healthOverrides,
    loading,
    hasLoaded,
    error,
    refetch: fetchIndexers,
    updateIndexerFromTest,
  };
}
