import { type RefObject, useCallback, useEffect, useId, useRef } from "react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { Tabs, TabsPanel } from "@/components/ui/tabs";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import { useDownloadQueueSelection } from "@/hooks/useDownloadQueueSelection";
import {
  type DownloadClientInfo,
  type DownloadTorrentActionType,
  type DownloadTorrentItem,
  type DownloadTorrentMetadataRequest,
} from "@/lib/api";
import {
  type DownloadQueueTelemetry,
  EMPTY_DOWNLOAD_TELEMETRY,
} from "@/lib/downloadQueueUtils";

import { DownloadQueueBulkBar } from "./downloads/DownloadQueueBulkBar";
import { DownloadQueueCard } from "./downloads/DownloadQueueCard";
import { DownloadQueueHeader } from "./downloads/DownloadQueueHeader";
import { DownloadQueueListBody } from "./downloads/DownloadQueueListBody";
import { DownloadQueueTelemetryBar } from "./downloads/DownloadQueueTelemetryBar";
import { DownloadQueueToolbar } from "./downloads/DownloadQueueToolbar";
import { useDownloadsQueueActions } from "./downloads/useDownloadsQueueActions";
import { useDownloadsQueueFilters } from "./downloads/useDownloadsQueueFilters";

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
  const {
    activeTab,
    setActiveTab,
    queueSearch,
    setQueueSearch,
    selectedCategory,
    setSelectedCategory,
    selectedTag,
    setSelectedTag,
    sortKey,
    setSortKey,
    resolvedClientId,
    resetFilters,
    resetAllFiltersAndTab,
    categoryOptions,
    tagOptions,
    supportsCategories,
    supportsTags,
    tagLabel,
    visibleTorrents,
    hasActiveFilters,
    tabs,
  } = useDownloadsQueueFilters({
    open,
    clientName,
    activeClient,
    selectedClientId,
    torrents,
  });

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
  const visibleTorrentsRef = useRef<DownloadTorrentItem[]>([]);
  const announcedTorrentErrorsRef = useRef<Map<string, string>>(new Map());
  const { announceAssertive } = useAnnouncer();

  visibleTorrentsRef.current = visibleTorrents;

  useEffect(() => {
    if (!open) {
      announcedTorrentErrorsRef.current.clear();
      return;
    }

    const activeErrorHashes = new Set<string>();
    const newAnnouncements: string[] = [];

    for (const item of torrents) {
      const hashKey = item.info_hash.toLowerCase();
      const errorMessage = item.error_message?.trim();
      if (!errorMessage) {
        announcedTorrentErrorsRef.current.delete(hashKey);
        continue;
      }

      activeErrorHashes.add(hashKey);
      if (announcedTorrentErrorsRef.current.get(hashKey) !== errorMessage) {
        announcedTorrentErrorsRef.current.set(hashKey, errorMessage);
        newAnnouncements.push(
          `Torrent error for ${item.name}: ${errorMessage}`
        );
      }
    }

    for (const hashKey of announcedTorrentErrorsRef.current.keys()) {
      if (!activeErrorHashes.has(hashKey)) {
        announcedTorrentErrorsRef.current.delete(hashKey);
      }
    }

    if (newAnnouncements.length > 0) {
      announceAssertive(newAnnouncements.join(". "));
    }
  }, [announceAssertive, open, torrents]);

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

  const handleClose = useCallback(() => {
    resetFilters();
    resetAll();
    onClose();
  }, [onClose, resetAll, resetFilters]);

  const {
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
  } = useDownloadsQueueActions({
    visibleTorrentsRef,
    closeBtnRef,
    activeSelectedHashes,
    clearSelection,
    toggleItemConfirmRemove,
    cancelItemConfirmRemove,
    pruneRemovedHash,
    onAction,
    onBulkAction,
  });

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
