import {
  type KeyboardEvent,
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
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type { DownloadTorrentItem } from "@/lib/api";

import { DownloadQueueCard } from "./downloads/DownloadQueueCard";

type QueueFilterTab = "all" | "downloading" | "seeding" | "paused";

interface DownloadsQueueDrawerProps {
  open: boolean;
  onClose: () => void;
  clientName: string;
  torrents: DownloadTorrentItem[];
  loading: boolean;
  error: string | null;
  actionPendingHashes: Set<string>;
  onRefresh: () => void;
  onAction: (
    infoHash: string,
    action: "pause" | "resume" | "remove",
    deleteFiles?: boolean
  ) => Promise<boolean>;
  restoreFocusTo?:
    RefObject<HTMLElement | null> | HTMLElement | null | undefined;
}

export function DownloadsQueueDrawer({
  open,
  onClose,
  clientName,
  torrents,
  loading,
  error,
  actionPendingHashes,
  onRefresh,
  onAction,
  restoreFocusTo,
}: DownloadsQueueDrawerProps) {
  const [activeTab, setActiveTab] = useState<QueueFilterTab>("all");
  const [confirmRemoveHash, setConfirmRemoveHash] = useState<string | null>(
    null
  );
  const titleId = useId();
  const tabsPrefix = useId();
  const panelId = `${tabsPrefix}-panel`;
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef<Record<QueueFilterTab, HTMLButtonElement | null>>({
    all: null,
    downloading: null,
    seeding: null,
    paused: null,
  });
  const removeBtnRefsByHash = useRef<Map<string, HTMLButtonElement>>(new Map());
  const visibleTorrentsRef = useRef<DownloadTorrentItem[]>([]);
  const { scheduleFocus, scheduleListFocus } = useFocusRestoration();

  const counts = useMemo(() => {
    let downloading = 0;
    let seeding = 0;
    let paused = 0;
    for (const item of torrents) {
      if (
        item.state === "downloading" ||
        item.state === "queued" ||
        item.state === "checking" ||
        item.state === "stalled"
      ) {
        downloading++;
      } else if (item.state === "seeding") {
        seeding++;
      } else if (item.state === "paused") {
        paused++;
      }
    }
    return { all: torrents.length, downloading, seeding, paused };
  }, [torrents]);

  const visibleTorrents = useMemo(() => {
    if (activeTab === "all") return torrents;
    if (activeTab === "downloading") {
      return torrents.filter(
        (t) =>
          t.state === "downloading" ||
          t.state === "queued" ||
          t.state === "checking" ||
          t.state === "stalled"
      );
    }
    if (activeTab === "seeding") {
      return torrents.filter((t) => t.state === "seeding");
    }
    return torrents.filter((t) => t.state === "paused");
  }, [activeTab, torrents]);

  visibleTorrentsRef.current = visibleTorrents;

  const tabs = useMemo<
    Array<{ id: QueueFilterTab; label: string; count: number }>
  >(
    () => [
      { id: "all", label: "All", count: counts.all },
      { id: "downloading", label: "Downloading", count: counts.downloading },
      { id: "seeding", label: "Seeding", count: counts.seeding },
      { id: "paused", label: "Paused", count: counts.paused },
    ],
    [counts.all, counts.downloading, counts.paused, counts.seeding]
  );

  const handleTabKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
      let nextIndex: number | null = null;
      if (e.key === "ArrowRight") {
        nextIndex = (currentIndex + 1) % tabs.length;
      } else if (e.key === "ArrowLeft") {
        nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
      } else if (e.key === "Home") {
        nextIndex = 0;
      } else if (e.key === "End") {
        nextIndex = tabs.length - 1;
      }
      if (nextIndex === null) return;
      e.preventDefault();
      const nextTab = tabs[nextIndex];
      if (!nextTab) return;
      setActiveTab(nextTab.id);
      tabRefs.current[nextTab.id]?.focus();
    },
    [tabs]
  );

  const handleTogglePauseResume = useCallback(
    (infoHash: string, isPaused: boolean) => {
      void onAction(infoHash, isPaused ? "resume" : "pause");
    },
    [onAction]
  );

  const handleToggleConfirmRemove = useCallback(
    (hashKey: string, isConfirming: boolean) => {
      setConfirmRemoveHash(isConfirming ? null : hashKey);
    },
    []
  );

  const handleCancelRemove = useCallback(
    (hashKey: string) => {
      setConfirmRemoveHash(null);
      scheduleFocus(() => removeBtnRefsByHash.current.get(hashKey) ?? null);
    },
    [scheduleFocus]
  );

  const handleConfirmRemove = useCallback(
    async (
      infoHash: string,
      _hashKey: string,
      deleteFiles: boolean,
      index: number
    ) => {
      const ok = await onAction(infoHash, "remove", deleteFiles);
      if (ok) {
        setConfirmRemoveHash(null);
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
    [onAction, scheduleListFocus]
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
          isPending={actionPendingHashes.has(hashKey)}
          isConfirmingRemove={confirmRemoveHash === hashKey}
          onTogglePauseResume={handleTogglePauseResume}
          onToggleConfirmRemove={handleToggleConfirmRemove}
          onConfirmRemove={handleConfirmRemove}
          onCancelRemove={handleCancelRemove}
          onRegisterRemoveButton={handleRegisterRemoveButton}
        />
      );
    },
    [
      actionPendingHashes,
      clientName,
      confirmRemoveHash,
      handleCancelRemove,
      handleConfirmRemove,
      handleRegisterRemoveButton,
      handleToggleConfirmRemove,
      handleTogglePauseResume,
    ]
  );

  const activeTabId = `${tabsPrefix}-tab-${activeTab}`;

  return (
    <ModalDialog
      open={open}
      onClose={() => {
        setConfirmRemoveHash(null);
        onClose();
      }}
      labelledBy={titleId}
      restoreFocusTo={restoreFocusTo}
      containerClassName="justify-end items-stretch p-0"
      backdropClassName="bg-black/40 backdrop-blur-[1px]"
      panelClassName="flex flex-col w-full max-w-lg h-full bg-background border-l border-border shadow-2xl animate-in slide-in-from-right duration-200"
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
              onClick={onClose}
              aria-label="Close downloads queue"
              className="h-8 w-8 rounded-full"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter download queue"
          className="flex items-center gap-1.5 px-5 py-2.5 border-b border-border/50 bg-secondary/20 overflow-x-auto"
        >
          {tabs.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={`${tabsPrefix}-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={panelId}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  selected
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono tabular-nums text-[10px] opacity-85">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div
          id={panelId}
          role="tabpanel"
          aria-labelledby={activeTabId}
          tabIndex={0}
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
                Send a torrent from search results to track live progress here.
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
        </div>
      </div>
    </ModalDialog>
  );
}
