import { useCallback, useEffect, useMemo, useState } from "react";

import type { DownloadTorrentItem } from "@/lib/api";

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

  const liveHashMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of torrents) {
      map.set(t.info_hash.toLowerCase(), t.info_hash);
    }
    return map;
  }, [torrents]);

  const visibleHashMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of scopedTorrents) {
      map.set(t.info_hash.toLowerCase(), t.info_hash);
    }
    return map;
  }, [scopedTorrents]);

  const activeSelectedHashes = useMemo(() => {
    const list: string[] = [];
    for (const key of selectedHashes) {
      const raw = visibleHashMap.get(key);
      if (raw) list.push(raw);
    }
    return list;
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
