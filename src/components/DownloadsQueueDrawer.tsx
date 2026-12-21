import {
  type RefObject,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Activity,
  AlertTriangle,
  HardDriveDownload,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { Virtuoso } from "react-virtuoso";

import { Button } from "@/components/ui/button";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Tabs, TabsPanel } from "@/components/ui/tabs";
import { useDownloadQueueSelection } from "@/hooks/useDownloadQueueSelection";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import {
  type DownloadClientInfo,
  type DownloadTorrentActionType,
  type DownloadTorrentItem,
  type DownloadTorrentMetadataRequest,
} from "@/lib/api";
import {
  type DownloadQueueTelemetry,
  EMPTY_DOWNLOAD_TELEMETRY,
  type QueueFilterTab,
  type QueueSortKey,
  countQueueTabs,
  filterAndSortQueueTorrents,
} from "@/lib/downloadQueueUtils";

import { DownloadQueueBulkBar } from "./downloads/DownloadQueueBulkBar";
import { DownloadQueueCard } from "./downloads/DownloadQueueCard";
import { DownloadQueueTelemetryBar } from "./downloads/DownloadQueueTelemetryBar";
import { DownloadQueueToolbar } from "./downloads/DownloadQueueToolbar";

interface DownloadsQueueDrawerProps {
  open: boolean;
  onClose: () => void;
  clientName: string;
  activeClient?: DownloadClientInfo | undefined;
  torrents: DownloadTorrentItem[];
  telemetry?: DownloadQueueTelemetry | undefined;
  altSpeedPending?: boolean | undefined;
  loading: boolean;
  error: string | null;
  actionPendingHashes: Set<string>;
  onRefresh: () => void;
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
  onUpdateMetadata?:
    | ((
        payload: Omit<DownloadTorrentMetadataRequest, "client_id">
      ) => Promise<boolean>)
    | undefined;
  onToggleAltSpeed?: (() => void) | undefined;
  restoreFocusTo?:
    RefObject<HTMLElement | null> | HTMLElement | null | undefined;
}

export function DownloadsQueueDrawer({
  open,
  onClose,
  clientName,
  activeClient,
  torrents,
  telemetry = EMPTY_DOWNLOAD_TELEMETRY,
  altSpeedPending = false,
  loading,
  error,
  actionPendingHashes,
  onRefresh,
  onAction,
  onBulkAction,
  onUpdateMetadata,
  onToggleAltSpeed,
  restoreFocusTo,
}: DownloadsQueueDrawerProps) {
  const [activeTab, setActiveTab] = useState<QueueFilterTab>("all");
  const [queueSearch, setQueueSearch] = useState("");
  const [sortKey, setSortKey] = useState<QueueSortKey>("added_desc");
  const {
    selectedHashes,
    activeSelectedHashes,
    confirmRemoveHash,
    confirmingBulkRemove,
    toggleSelect: handleToggleSelect,
    clearSelection,
    toggleItemConfirmRemove,
    cancelItemConfirmRemove,
    toggleBulkConfirmRemove,
    cancelBulkConfirmRemove,
    pruneRemovedHash,
    resetAll,
  } = useDownloadQueueSelection({ open, clientName, torrents });
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const removeBtnRefsByHash = useRef<Map<string, HTMLButtonElement>>(new Map());
  const visibleTorrentsRef = useRef<DownloadTorrentItem[]>([]);
  const { scheduleFocus, scheduleListFocus } = useFocusRestoration();

  const counts = useMemo(() => countQueueTabs(torrents), [torrents]);

  const visibleTorrents = useMemo(
    () => filterAndSortQueueTorrents(torrents, activeTab, queueSearch, sortKey),
    [activeTab, queueSearch, sortKey, torrents]
  );

  visibleTorrentsRef.current = visibleTorrents;

  const tabs = useMemo<
    Array<{ id: QueueFilterTab; label: string; count: number }>
  >(
    () => [
      { id: "all", label: "All", count: counts.all },
      { id: "downloading", label: "Downloading", count: counts.downloading },
      { id: "seeding", label: "Seeding", count: counts.seeding },
      { id: "paused", label: "Paused", count: counts.paused },
      { id: "error", label: "Error", count: counts.error },
    ],
    [
      counts.all,
      counts.downloading,
      counts.error,
      counts.paused,
      counts.seeding,
    ]
  );

  const handleTogglePauseResume = useCallback(
    (infoHash: string, isPaused: boolean) => {
      void onAction(infoHash, isPaused ? "resume" : "pause");
    },
    [onAction]
  );

  const handleRecheck = useCallback(
    (infoHash: string) => {
      void onAction(infoHash, "recheck");
    },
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

  const handleClose = useCallback(() => {
    resetAll();
    onClose();
  }, [onClose, resetAll]);

  const handleClearSelection = useCallback(() => {
    clearSelection();
    scheduleFocus(() => closeBtnRef.current);
  }, [clearSelection, scheduleFocus]);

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
      onAction,
      onBulkAction,
      scheduleFocus,
    ]
  );

  const handleToggleConfirmRemove = useCallback(
    (hashKey: string, _isConfirming: boolean) => {
      toggleItemConfirmRemove(hashKey);
    },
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
    [onAction, pruneRemovedHash, scheduleListFocus]
  );

  const handleRegisterRemoveButton = useCallback(
    (hashKey: string, el: HTMLButtonElement | null) => {
      if (el) {
        removeBtnRefsByHash.current.set(hashKey, el);
      } else {
        removeBtnRefsByHash.current.delete(hashKey);
      }
    },
    []
  );

  const computeItemKey = useCallback(
    (_index: number, item: DownloadTorrentItem) => item.info_hash,
    []
  );

  const renderQueueItem = useCallback(
    (index: number, item: DownloadTorrentItem) => {
      const hashKey = item.info_hash.toLowerCase();
      return (
        <DownloadQueueCard
          item={item}
          index={index}
          clientName={clientName}
          client={activeClient}
          isPending={actionPendingHashes.has(hashKey)}
          isConfirmingRemove={confirmRemoveHash === hashKey}
          isSelected={selectedHashes.has(hashKey)}
          onToggleSelect={handleToggleSelect}
          onTogglePauseResume={handleTogglePauseResume}
          onRecheck={handleRecheck}
          onReannounce={handleReannounce}
          onPriorityAction={handlePriorityAction}
          onUpdateMetadata={onUpdateMetadata}
          onRefreshQueue={onRefresh}
          onToggleConfirmRemove={handleToggleConfirmRemove}
          onConfirmRemove={handleConfirmRemove}
          onCancelRemove={handleCancelRemove}
          onRegisterRemoveButton={handleRegisterRemoveButton}
        />
      );
    },
    [
      actionPendingHashes,
      activeClient,
      clientName,
      confirmRemoveHash,
      handleCancelRemove,
      handleConfirmRemove,
      handlePriorityAction,
      handleReannounce,
      handleRecheck,
      handleRegisterRemoveButton,
      handleToggleConfirmRemove,
      handleTogglePauseResume,
      handleToggleSelect,
      onRefresh,
      onUpdateMetadata,
      selectedHashes,
    ]
  );

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      labelledBy={titleId}
      initialFocusRef={closeBtnRef}
      restoreFocusTo={restoreFocusTo}
      containerClassName="justify-end items-stretch p-0"
      backdropClassName="bg-black/40 backdrop-blur-[1px]"
      panelClassName="flex flex-col w-full max-w-lg h-full max-h-none bg-background border-l border-border shadow-2xl animate-in slide-in-from-right duration-200"
    >
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <HardDriveDownload
              className="h-5 w-5 text-primary shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2
                id={titleId}
                className="text-base font-bold text-foreground truncate"
              >
                Downloads Queue
              </h2>
              <p className="text-xs text-muted-foreground truncate">
                {clientName} · {torrents.length} torrent
                {torrents.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Refresh download queue"
              className="h-8 w-8 rounded-full"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
            </Button>
            <Button
              ref={closeBtnRef}
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleClose}
              aria-label="Close downloads queue"
              className="h-8 w-8 rounded-full"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Telemetry & Alt-Speed Bar */}
        <DownloadQueueTelemetryBar
          telemetry={telemetry}
          altSpeedPending={altSpeedPending}
          onToggleAltSpeed={onToggleAltSpeed}
        />

        {/* Filter Tabs, Search/Sort Controls & Body */}
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="flex-1 min-h-0 flex flex-col"
        >
          <DownloadQueueToolbar
            tabs={tabs}
            activeTab={activeTab}
            queueSearch={queueSearch}
            sortKey={sortKey}
            onQueueSearchChange={setQueueSearch}
            onSortKeyChange={setSortKey}
          />

          <TabsPanel
            value={activeTab}
            className="flex-1 min-h-0 flex flex-col p-4 gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
          >
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive flex items-start gap-2 shrink-0"
              >
                <AlertTriangle
                  className="h-4 w-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">Download client unreachable</p>
                  <p className="opacity-90 mt-0.5">{error}</p>
                </div>
              </div>
            )}

            {loading && torrents.length === 0 ? (
              <div
                role="status"
                aria-live="polite"
                className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-2"
              >
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                <p className="text-xs">Loading active torrents...</p>
              </div>
            ) : visibleTorrents.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground gap-2">
                <Activity className="h-6 w-6 opacity-50" aria-hidden="true" />
                <p className="text-sm font-medium text-foreground">
                  No torrents in this view
                </p>
                <p className="text-xs max-w-xs">
                  Send a torrent from search results to track live progress
                  here.
                </p>
              </div>
            ) : (
              <Virtuoso
                className="flex-1 min-h-0"
                data={visibleTorrents}
                overscan={200}
                computeItemKey={computeItemKey}
                itemContent={renderQueueItem}
              />
            )}
          </TabsPanel>
        </Tabs>

        {/* Sticky Bulk Actions Bar */}
        {activeSelectedHashes.length > 0 && (
          <DownloadQueueBulkBar
            selectedCount={activeSelectedHashes.length}
            selectedHashes={activeSelectedHashes}
            clientName={clientName}
            client={activeClient}
            disabled={actionPendingHashes.size > 0}
            confirmingRemove={confirmingBulkRemove}
            onToggleConfirmRemove={toggleBulkConfirmRemove}
            onCancelConfirmRemove={cancelBulkConfirmRemove}
            onBulkAction={handleBulkAction}
            onUpdateMetadata={onUpdateMetadata}
            onClearSelection={handleClearSelection}
          />
        )}
      </div>
    </ModalDialog>
  );
}
