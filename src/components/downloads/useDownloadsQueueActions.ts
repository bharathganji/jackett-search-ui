import { type RefObject, useCallback, useRef } from "react";

import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type { DownloadTorrentActionType, DownloadTorrentItem } from "@/lib/api";

interface UseDownloadsQueueActionsOptions {
  visibleTorrentsRef: RefObject<DownloadTorrentItem[]>;
  closeBtnRef: RefObject<HTMLButtonElement | null>;
  activeSelectedHashes: string[];
  clearSelection: () => void;
  toggleItemConfirmRemove: (hashKey: string) => void;
  cancelItemConfirmRemove: () => void;
  pruneRemovedHash: (hashKey: string) => void;
  onAction: (
    infoHash: string,
    action: DownloadTorrentActionType,
    deleteFiles?: boolean
  ) => Promise<boolean>;
  onBulkAction?:
    | ((
        hashes: string[],
        action: DownloadTorrentActionType,
        deleteFiles?: boolean
      ) => Promise<boolean>)
    | undefined;
}

export function useDownloadsQueueActions({
  visibleTorrentsRef,
  closeBtnRef,
  activeSelectedHashes,
  clearSelection,
  toggleItemConfirmRemove,
  cancelItemConfirmRemove,
  pruneRemovedHash,
  onAction,
  onBulkAction,
}: UseDownloadsQueueActionsOptions) {
  const removeBtnRefsByHash = useRef<Map<string, HTMLButtonElement>>(new Map());
  const { scheduleFocus, scheduleListFocus } = useFocusRestoration();

  const handleTogglePauseResume = useCallback(
    (infoHash: string, isPaused: boolean) =>
      void onAction(infoHash, isPaused ? "resume" : "pause"),
    [onAction]
  );

  const handleRecheck = useCallback(
    (infoHash: string) => void onAction(infoHash, "recheck"),
    [onAction]
  );

  const handleReannounce = useCallback(
    (infoHash: string) => onAction(infoHash, "reannounce"),
    [onAction]
  );

  const handlePriorityAction = useCallback(
    (
      infoHash: string,
      action: Extract<
        DownloadTorrentActionType,
        "top_prio" | "toggle_sequential" | "toggle_first_last_prio"
      >
    ) => onAction(infoHash, action),
    [onAction]
  );

  const handleClearSelection = useCallback(() => {
    clearSelection();
    scheduleFocus(() => closeBtnRef.current);
  }, [clearSelection, closeBtnRef, scheduleFocus]);

  const handleBulkAction = useCallback(
    async (action: DownloadTorrentActionType, deleteFiles?: boolean) => {
      if (activeSelectedHashes.length === 0) return false;
      const ok = onBulkAction
        ? await onBulkAction(activeSelectedHashes, action, deleteFiles)
        : await Promise.all(
            activeSelectedHashes.map((h) => onAction(h, action, deleteFiles))
          ).then((res) => res.some(Boolean));
      if (ok && action === "remove") {
        clearSelection();
        scheduleFocus(() => closeBtnRef.current);
      }
      return ok;
    },
    [
      activeSelectedHashes,
      clearSelection,
      closeBtnRef,
      onAction,
      onBulkAction,
      scheduleFocus,
    ]
  );

  const handleToggleConfirmRemove = useCallback(
    (hashKey: string) => toggleItemConfirmRemove(hashKey),
    [toggleItemConfirmRemove]
  );

  const handleCancelRemove = useCallback(
    (hashKey: string) => {
      cancelItemConfirmRemove();
      scheduleFocus(() => removeBtnRefsByHash.current.get(hashKey) ?? null);
    },
    [cancelItemConfirmRemove, scheduleFocus]
  );

  const handleConfirmRemove = useCallback(
    async (
      infoHash: string,
      hashKey: string,
      deleteFiles: boolean,
      index: number
    ) => {
      const ok = await onAction(infoHash, "remove", deleteFiles);
      if (ok) {
        pruneRemovedHash(hashKey);
        scheduleListFocus(
          () =>
            visibleTorrentsRef.current.map(
              (t) =>
                removeBtnRefsByHash.current.get(t.info_hash.toLowerCase()) ??
                null
            ),
          index,
          () => closeBtnRef.current
        );
      }
    },
    [
      closeBtnRef,
      onAction,
      pruneRemovedHash,
      scheduleListFocus,
      visibleTorrentsRef,
    ]
  );

  const handleRegisterRemoveButton = useCallback(
    (hashKey: string, el: HTMLButtonElement | null) => {
      if (el) removeBtnRefsByHash.current.set(hashKey, el);
      else removeBtnRefsByHash.current.delete(hashKey);
    },
    []
  );

  return {
    handleTogglePauseResume,
    handleRecheck,
    handleReannounce,
    handlePriorityAction,
    handleClearSelection,
    handleBulkAction,
    handleToggleConfirmRemove,
    handleCancelRemove,
    handleConfirmRemove,
    handleRegisterRemoveButton,
  };
}
