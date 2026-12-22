import {
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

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
  collectQueueCategories,
  collectQueueTags,
  countQueueTabs,
  filterAndSortQueueTorrents,
} from "@/lib/downloadQueueUtils";

import { DownloadQueueBulkBar } from "./downloads/DownloadQueueBulkBar";
import { DownloadQueueCard } from "./downloads/DownloadQueueCard";
import { DownloadQueueHeader } from "./downloads/DownloadQueueHeader";
import { DownloadQueueListBody } from "./downloads/DownloadQueueListBody";
import { DownloadQueueTelemetryBar } from "./downloads/DownloadQueueTelemetryBar";
import { DownloadQueueToolbar } from "./downloads/DownloadQueueToolbar";

const computeTorrentItemKey = (_index: number, item: DownloadTorrentItem) =>
  item.info_hash;

interface DownloadsQueueDrawerProps {
  open: boolean;
  onClose: () => void;
  clientName: string;
  activeClient?: DownloadClientInfo | undefined;
  clients?: readonly DownloadClientInfo[] | undefined;
  selectedClientId?: string | undefined;
  onSelectClient?: ((clientId: string) => void) | undefined;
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
  clients,
  selectedClientId,
  onSelectClient,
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
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedTag, setSelectedTag] = useState("");
  const [sortKey, setSortKey] = useState<QueueSortKey>("added_desc");

  const resolvedClientId = selectedClientId ?? activeClient?.id;

  const resetFilters = useCallback(() => {
    setQueueSearch("");
    setSelectedCategory("");
    setSelectedTag("");
  }, []);

  const resetAllFiltersAndTab = useCallback(() => {
    setActiveTab("all");
    resetFilters();
  }, [resetFilters]);

  useEffect(() => {
    if (!open) resetFilters();
  }, [open, resetFilters]);

  useEffect(() => {
    resetFilters();
  }, [resolvedClientId, clientName, resetFilters]);

  const counts = useMemo(() => countQueueTabs(torrents), [torrents]);

  const categoryOptions = useMemo(
    () => collectQueueCategories(activeClient, torrents),
    [activeClient, torrents]
  );

  const tagOptions = useMemo(
    () => collectQueueTags(activeClient, torrents),
    [activeClient, torrents]
  );

  const supportsCategories = activeClient?.supports_categories ?? false;
  const supportsTags = activeClient?.supports_tags ?? false;
  const tagLabel = activeClient?.type === "transmission" ? "Labels" : "Tags";

  const visibleTorrents = useMemo(
    () =>
      filterAndSortQueueTorrents(torrents, activeTab, queueSearch, sortKey, {
        category: supportsCategories ? selectedCategory : "",
        tag: supportsTags ? selectedTag : "",
      }),
    [
      activeTab,
      queueSearch,
      selectedCategory,
      selectedTag,
      sortKey,
      supportsCategories,
      supportsTags,
      torrents,
    ]
  );

  const {
    selectedHashes,
    activeSelectedHashes,
    confirmRemoveHash,
    confirmingBulkRemove,
    toggleSelect: handleToggleSelect,
    selectAllVisible,
    deselectAllVisible,
    clearSelection,
    toggleItemConfirmRemove,
    cancelItemConfirmRemove,
    toggleBulkConfirmRemove,
    cancelBulkConfirmRemove,
    pruneRemovedHash,
    resetAll,
  } = useDownloadQueueSelection({
    open,
    clientName,
    clientId: resolvedClientId,
    torrents,
    visibleTorrents,
  });

  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const removeBtnRefsByHash = useRef<Map<string, HTMLButtonElement>>(new Map());
  const visibleTorrentsRef = useRef<DownloadTorrentItem[]>([]);
  const { scheduleFocus, scheduleListFocus } = useFocusRestoration();

  visibleTorrentsRef.current = visibleTorrents;

  const hasActiveFilters =
    activeTab !== "all" ||
    queueSearch.trim().length > 0 ||
    (supportsCategories && selectedCategory !== "") ||
    (supportsTags && selectedTag !== "");

  const allVisibleSelected =
    visibleTorrents.length > 0 &&
    activeSelectedHashes.length === visibleTorrents.length;
  const someVisibleSelected =
    activeSelectedHashes.length > 0 &&
    activeSelectedHashes.length < visibleTorrents.length;

  const handleToggleSelectAllVisible = useCallback(
    () => (allVisibleSelected ? deselectAllVisible() : selectAllVisible()),
    [allVisibleSelected, deselectAllVisible, selectAllVisible]
  );

  const handleSelectClient = useCallback(
    (nextClientId: string) => {
      resetFilters();
      resetAll();
      onSelectClient?.(nextClientId);
    },
    [onSelectClient, resetAll, resetFilters]
  );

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
    [counts]
  );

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

  const handleClose = useCallback(() => {
    resetFilters();
    resetAll();
    onClose();
  }, [onClose, resetAll, resetFilters]);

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
    [onAction, pruneRemovedHash, scheduleListFocus]
  );

  const handleRegisterRemoveButton = useCallback(
    (hashKey: string, el: HTMLButtonElement | null) => {
      if (el) removeBtnRefsByHash.current.set(hashKey, el);
      else removeBtnRefsByHash.current.delete(hashKey);
    },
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
        <DownloadQueueHeader
          titleId={titleId}
          clientName={clientName}
          clients={clients}
          resolvedClientId={resolvedClientId}
          onSelectClient={onSelectClient ? handleSelectClient : undefined}
          torrentCount={torrents.length}
          loading={loading}
          onRefresh={onRefresh}
          onClose={handleClose}
          closeBtnRef={closeBtnRef}
        />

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
            supportsCategories={supportsCategories}
            supportsTags={supportsTags}
            tagLabel={tagLabel}
            categories={categoryOptions}
            tags={tagOptions}
            selectedCategory={selectedCategory}
            selectedTag={selectedTag}
            onCategoryChange={setSelectedCategory}
            onTagChange={setSelectedTag}
          />

          <TabsPanel
            value={activeTab}
            className="flex-1 min-h-0 flex flex-col p-4 gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
          >
            <DownloadQueueListBody
              torrents={torrents}
              visibleTorrents={visibleTorrents}
              loading={loading}
              error={error}
              hasActiveFilters={hasActiveFilters}
              allVisibleSelected={allVisibleSelected}
              someVisibleSelected={someVisibleSelected}
              onToggleSelectAllVisible={handleToggleSelectAllVisible}
              onResetFilters={resetAllFiltersAndTab}
              computeItemKey={computeTorrentItemKey}
              renderQueueItem={renderQueueItem}
            />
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
