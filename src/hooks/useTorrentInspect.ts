import { useCallback, useEffect, useRef, useState } from "react";

import {
  type TorrentInspectResponse,
  inspectTorrent,
} from "@/lib/torrentInspectApi";

export const MAX_INSPECT_CACHE_ENTRIES = 25;

const inspectSessionCache = new Map<string, TorrentInspectResponse>();

function getCachedInspect(url: string): TorrentInspectResponse | null {
  const cached = inspectSessionCache.get(url);
  if (!cached) return null;
  inspectSessionCache.delete(url);
  inspectSessionCache.set(url, cached);
  return cached;
}

function setCachedInspect(url: string, value: TorrentInspectResponse): void {
  if (inspectSessionCache.has(url)) {
    inspectSessionCache.delete(url);
  }
  inspectSessionCache.set(url, value);
  while (inspectSessionCache.size > MAX_INSPECT_CACHE_ENTRIES) {
    const oldestKey = inspectSessionCache.keys().next().value;
    if (oldestKey === undefined) break;
    inspectSessionCache.delete(oldestKey);
  }
}

export function clearTorrentInspectCache(): void {
  inspectSessionCache.clear();
}

export function useTorrentInspect(downloadUrl: string | null, active: boolean) {
  const [data, setData] = useState<TorrentInspectResponse | null>(() =>
    downloadUrl ? getCachedInspect(downloadUrl) : null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const runInspect = useCallback(async (url: string, force = false) => {
    if (!force) {
      const cached = getCachedInspect(url);
      if (cached) {
        setData(cached);
        setError(null);
        setLoading(false);
        return;
      }
    }

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const result = await inspectTorrent(url, controller.signal);
      if (controller.signal.aborted) return;
      setCachedInspect(url, result);
      setData(result);
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof Error && err.name === "AbortError")
      ) {
        return;
      }
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Failed to inspect torrent file"
      );
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;

    if (!downloadUrl) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }

    const cached = getCachedInspect(downloadUrl);
    setData(cached);
    setError(null);

    if (active && !cached) {
      void runInspect(downloadUrl, false);
    } else {
      setLoading(false);
    }

    return () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, [active, downloadUrl, runInspect]);

  const retry = useCallback(() => {
    if (!downloadUrl) return;
    void runInspect(downloadUrl, true);
  }, [downloadUrl, runInspect]);

  return { data, loading, error, retry };
}
