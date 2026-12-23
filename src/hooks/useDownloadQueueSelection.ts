import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { DownloadTorrentItem } from "@/lib/api";

const EMPTY_HASHES: string[] = [];

function stabilizeHashMap(
  prev: Map<string, string>,
  items: readonly DownloadTorrentItem[]
): Map<string, string> {
  let same = prev.size === items.length;
  if (same) {
    for (let i = 0; i < items.length; i++) {
      const raw = items[i]!.info_hash;
      const key = raw.toLowerCase();
      if (prev.get(key) !== raw) {
        same = false;
        break;
      }
    }
  }
  if (same) return prev;
  const map = new Map<string, string>();
  for (const t of items) {
    map.set(t.info_hash.toLowerCase(), t.info_hash);
  }
  return map;
}

export interface UseDownloadQueueSelectionOptions {
  open: boolean;
  clientName: string;
  clientId?: string | undefined;
  torrents: readonly DownloadTorrentItem[];
  visibleTorrents?: readonly DownloadTorrentItem[] | undefined;
}

export function useDownloadQueueSelection({
  open,
  clientName,
  clientId,
  torrents,
  visibleTorrents,
}: UseDownloadQueueSelectionOptions) {
  const [selectedHashes, setSelectedHashes] = useState<Set<string>>(
    () => new Set()
  );
  const [confirmRemoveHash, setConfirmRemoveHash] = useState<string | null>(
    null
  );
  const [confirmingBulkRemove, setConfirmingBulkRemove] = useState(false);

  const resetAll = useCallback(() => {
    setSelectedHashes(new Set());
    setConfirmRemoveHash(null);
    setConfirmingBulkRemove(false);
  }, []);

  useEffect(() => {
    if (!open) {
      resetAll();
    }
  }, [open, resetAll]);

  useEffect(() => {
    resetAll();
  }, [clientId, clientName, resetAll]);

  const scopedTorrents = visibleTorrents ?? torrents;

  const prevLiveHashMapRef = useRef<Map<string, string>>(new Map());
  const liveHashMap = useMemo(() => {
    const next = stabilizeHashMap(prevLiveHashMapRef.current, torrents);
    prevLiveHashMapRef.current = next;
    return next;
  }, [torrents]);

  const prevVisibleHashMapRef = useRef<Map<string, string>>(new Map());
  const visibleHashMap = useMemo(() => {
    const next = stabilizeHashMap(
      prevVisibleHashMapRef.current,
      scopedTorrents
    );
    prevVisibleHashMapRef.current = next;
    return next;
  }, [scopedTorrents]);

  const activeSelectedHashes = useMemo(() => {
    if (selectedHashes.size === 0 || visibleHashMap.size === 0) {
      return EMPTY_HASHES;
    }
    const list: string[] = [];
    for (const key of selectedHashes) {
      const raw = visibleHashMap.get(key);
      if (raw) list.push(raw);
    }
    return list.length === 0 ? EMPTY_HASHES : list;
  }, [selectedHashes, visibleHashMap]);

  useEffect(() => {
    if (activeSelectedHashes.length === 0 && confirmingBulkRemove) {
      setConfirmingBulkRemove(false);
    }
  }, [activeSelectedHashes.length, confirmingBulkRemove]);

  useEffect(() => {
    if (confirmRemoveHash && !liveHashMap.has(confirmRemoveHash)) {
      setConfirmRemoveHash(null);
    }
  }, [confirmRemoveHash, liveHashMap]);

  const toggleSelect = useCallback((infoHash: string) => {
    const key = infoHash.toLowerCase();
    setSelectedHashes((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    setConfirmingBulkRemove(false);
  }, []);

  const selectAllVisible = useCallback(() => {
    setSelectedHashes((prev) => {
      const next = new Set(prev);
      for (const t of scopedTorrents) {
        next.add(t.info_hash.toLowerCase());
      }
      return next;
    });
    setConfirmingBulkRemove(false);
  }, [scopedTorrents]);

  const deselectAllVisible = useCallback(() => {
    setSelectedHashes((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set(prev);
      for (const t of scopedTorrents) {
        next.delete(t.info_hash.toLowerCase());
      }
      return next;
    });
    setConfirmingBulkRemove(false);
  }, [scopedTorrents]);

  const clearSelection = useCallback(() => {
    setSelectedHashes(new Set());
    setConfirmingBulkRemove(false);
  }, []);

  const toggleItemConfirmRemove = useCallback((hashKey: string) => {
    setConfirmRemoveHash((prev) => {
      const next = prev === hashKey ? null : hashKey;
      if (next !== null) {
        setConfirmingBulkRemove(false);
      }
      return next;
    });
  }, []);

  const cancelItemConfirmRemove = useCallback(() => {
    setConfirmRemoveHash(null);
  }, []);

  const toggleBulkConfirmRemove = useCallback(() => {
    setConfirmingBulkRemove((prev) => {
      const next = !prev;
      if (next) {
        setConfirmRemoveHash(null);
      }
      return next;
    });
  }, []);

  const cancelBulkConfirmRemove = useCallback(() => {
    setConfirmingBulkRemove(false);
  }, []);

  const pruneRemovedHash = useCallback((hashKey: string) => {
    const normalized = hashKey.toLowerCase();
    setSelectedHashes((prev) => {
      if (!prev.has(normalized)) return prev;
      const next = new Set(prev);
      next.delete(normalized);
      return next;
    });
    setConfirmRemoveHash((prev) => (prev === normalized ? null : prev));
    setConfirmingBulkRemove(false);
  }, []);

  return {
    selectedHashes,
    activeSelectedHashes,
    confirmRemoveHash,
    confirmingBulkRemove,
    toggleSelect,
    selectAllVisible,
    deselectAllVisible,
    clearSelection,
    toggleItemConfirmRemove,
    cancelItemConfirmRemove,
    toggleBulkConfirmRemove,
    cancelBulkConfirmRemove,
    pruneRemovedHash,
    resetAll,
  };
}
