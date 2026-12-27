import {
  type RefObject,
  Suspense,
  lazy,
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import { Bookmark, X } from "lucide-react";
import { Virtuoso } from "react-virtuoso";

import { SavedTorrentCard } from "@/components/downloads/SavedTorrentCard";
import {
  type SavedSortMode,
  SavedTorrentsToolbar,
} from "@/components/downloads/SavedTorrentsToolbar";
import { Button } from "@/components/ui/button";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type { SavedTorrent } from "@/hooks/useSavedTorrents";
import type { DownloadSendResponse, DownloadTorrentItem } from "@/lib/api";
import type {
  BatchSendOverride,
  DownloadRoutingContext,
  DownloadSendOverride,
} from "@/lib/downloadRouting";
import {
  type LiveStatusBadge,
  resolveLiveDownloadStatus,
} from "@/lib/downloadStatus";
import {
  type QualityProfile,
  resolveQualityProfile,
} from "@/lib/qualityProfiles";
import { filterAndSortSavedTorrents } from "@/lib/searchActionHelpers";
import { getResultKey, parseSizeBytes } from "@/lib/searchUtils";
import type { JackettSearchResult, QualityPresetId } from "@/types/search";

const CompareTorrentsModal = lazy(() =>
  import("./CompareTorrentsModal").then((m) => ({
    default: m.CompareTorrentsModal,
  }))
);
const TorrentDetailsDrawer = lazy(() =>
  import("./TorrentDetailsDrawer").then((m) => ({
    default: m.TorrentDetailsDrawer,
  }))
);

interface SavedTorrentsDrawerProps {
  open: boolean;
  onClose: () => void;
  savedTorrents: SavedTorrent[];
  onRemove: (savedKey: string) => void;
  onClearAll: () => void;
  onUpdateMeta?:
    | ((
        savedKey: string,
        meta: { collection?: string | undefined; tags?: string[] | undefined }
      ) => void)
    | undefined;
  onCopySingle: (type: "magnet" | "source", content: string) => void;
  onCopyAllMagnets: (items: JackettSearchResult[]) => void;
  onExportTxt: (items: JackettSearchResult[], filename?: string) => void;
  onSendToClient?:
    | ((
        result: JackettSearchResult,
        keyOverride?: string,
        sendOverride?: DownloadSendOverride
      ) => void)
    | undefined;
  onBulkSendToClient?:
    | ((
        results: JackettSearchResult[],
        batchOverride?: BatchSendOverride
      ) => Promise<DownloadSendResponse | null> | void)
    | undefined;
  activeClientName?: string | undefined;
  downloadRouting?: DownloadRoutingContext | undefined;
  sendingKeys?: Set<string> | undefined;
  sentKeys?: Set<string> | undefined;
  liveStatusByHash?: ReadonlyMap<string, DownloadTorrentItem> | undefined;
  liveBadgeByHash?: ReadonlyMap<string, LiveStatusBadge> | undefined;
  batchSending?: boolean | undefined;
  activeQualityProfile?: QualityProfile | undefined;
  qualityPreset?: QualityPresetId | undefined;
  customQualityProfiles?: readonly QualityProfile[] | undefined;
  restoreFocusTo?:
    RefObject<HTMLElement | null> | HTMLElement | null | undefined;
}

export function SavedTorrentsDrawer({
  open,
  onClose,
  savedTorrents,
  onRemove,
  onClearAll,
  onUpdateMeta,
  onCopySingle,
  onCopyAllMagnets,
  onExportTxt,
  onSendToClient,
  onBulkSendToClient,
  activeClientName,
  downloadRouting,
  sendingKeys,
  sentKeys,
  liveStatusByHash,
  liveBadgeByHash,
  batchSending = false,
  activeQualityProfile,
  qualityPreset,
  customQualityProfiles,
  restoreFocusTo,
}: SavedTorrentsDrawerProps) {
  const resolvedQualityProfile = useMemo(
    () =>
      activeQualityProfile ??
      (qualityPreset
        ? resolveQualityProfile(qualityPreset, customQualityProfiles)
        : undefined),
    [activeQualityProfile, customQualityProfiles, qualityPreset]
  );
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const compareBtnRef = useRef<HTMLButtonElement>(null);
  const removeBtnMapRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [compareOpen, setCompareOpen] = useState(false);
  const [inspectedItem, setInspectedItem] =
    useState<JackettSearchResult | null>(null);
  const [inspectRestoreEl, setInspectRestoreEl] = useState<HTMLElement | null>(
    null
  );
  const [searchText, setSearchText] = useState("");
  const deferredSearchText = useDeferredValue(searchText);
  const [sortMode, setSortMode] = useState<SavedSortMode>("newest");
  const [selectedCollection, setSelectedCollection] = useState<string | null>(
    null
  );
  const [batchOverride, setBatchOverride] = useState<
    BatchSendOverride | undefined
  >(undefined);
  const { restoreFocus } = useFocusRestoration();
  const activeClientId = downloadRouting?.activeClient.id;

  useEffect(() => {
    if (!open) {
      setCompareOpen(false);
      setInspectedItem(null);
    }
    setBatchOverride(undefined);
  }, [open, activeClientId]);

  const collections = useMemo(() => {
    const names = new Set<string>();
    for (const item of savedTorrents) {
      if (item.collection) names.add(item.collection);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [savedTorrents]);

  const visibleTorrents = useMemo(
    () =>
      filterAndSortSavedTorrents(
        savedTorrents,
        deferredSearchText,
        selectedCollection,
        sortMode,
        parseSizeBytes
      ),
    [savedTorrents, deferredSearchText, selectedCollection, sortMode]
  );

  const visibleTorrentsRef = useRef(visibleTorrents);
  visibleTorrentsRef.current = visibleTorrents;

  const fallbackLiveStatusByHash = liveBadgeByHash
    ? undefined
    : liveStatusByHash;

  const handleRegisterRemoveButton = useCallback(
    (savedKey: string, el: HTMLButtonElement | null) => {
      if (el) {
        removeBtnMapRef.current.set(savedKey, el);
      } else {
        removeBtnMapRef.current.delete(savedKey);
      }
    },
    []
  );

  const handleRemoveItemClick = useCallback(
    (savedKey: string, index: number) => {
      onRemove(savedKey);
      restoreFocus(() => {
        const remainingKeys = visibleTorrentsRef.current
          .filter((item) => item.savedKey !== savedKey)
          .map((item) => item.savedKey);
        if (remainingKeys.length > 0) {
          const targetKey =
            remainingKeys[Math.min(index, remainingKeys.length - 1)];
          const targetEl = targetKey
            ? removeBtnMapRef.current.get(targetKey)
            : undefined;
          if (targetEl && targetEl.isConnected) return targetEl;
        }
        return closeBtnRef.current;
      });
    },
    [onRemove, restoreFocus]
  );

  const handleInspectDetails = useCallback(
    (res: JackettSearchResult, el: HTMLElement | null) => {
      setInspectRestoreEl(el);
      setInspectedItem(res);
    },
    []
  );

  const computeItemKey = useCallback(
    (_index: number, item: SavedTorrent) => item.savedKey,
    []
  );

  const renderSavedItem = useCallback(
    (index: number, item: SavedTorrent) => {
      const resultKey = getResultKey(item);
      const liveStatus = resolveLiveDownloadStatus(
        item,
        liveBadgeByHash,
        fallbackLiveStatusByHash
      );
      return (
        <div className="px-4 pb-2.5 first:pt-3">
          <SavedTorrentCard
            item={item}
            index={index}
            onRegisterRemoveButton={handleRegisterRemoveButton}
            onRemoveKey={handleRemoveItemClick}
            onCopySingle={onCopySingle}
            onSendToClient={onSendToClient}
            onInspectDetails={handleInspectDetails}
            onUpdateMeta={onUpdateMeta}
            activeClientName={activeClientName}
            isSending={sendingKeys?.has(resultKey) ?? false}
            isSent={sentKeys?.has(resultKey) ?? false}
            liveStatus={liveStatus}
          />
        </div>
      );
    },
    [
      activeClientName,
      fallbackLiveStatusByHash,
      handleInspectDetails,
      handleRegisterRemoveButton,
      handleRemoveItemClick,
      liveBadgeByHash,
      onCopySingle,
      onSendToClient,
      onUpdateMeta,
      sendingKeys,
      sentKeys,
    ]
  );

  if (!open) return null;

  const handleClearAllClick = () => {
    onClearAll();
    restoreFocus(() => closeBtnRef.current);
  };

  return (
    <>
      <ModalDialog
        open={open}
        onClose={onClose}
        labelledBy={titleId}
        initialFocusRef={closeBtnRef}
        restoreFocusTo={restoreFocusTo}
        containerClassName="justify-end items-stretch p-0"
        backdropClassName="bg-black/40 backdrop-blur-[1px]"
        panelClassName="flex flex-col w-full max-w-md h-full max-h-none bg-background border-l border-border shadow-2xl animate-in slide-in-from-right duration-200"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Bookmark className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id={titleId}
                className="text-base font-bold text-foreground leading-tight"
              >
                Saved Torrents ({savedTorrents.length})
              </h2>
              <p className="text-xs text-muted-foreground">
                Persisted locally across searches &amp; tabs
              </p>
            </div>
          </div>
          <Button
            ref={closeBtnRef}
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close saved torrents drawer"
            className="h-9 w-9 rounded-full"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Drawer-level bulk actions */}
        {savedTorrents.length > 0 && (
          <SavedTorrentsToolbar
            totalCount={savedTorrents.length}
            visibleTorrents={visibleTorrents}
            collections={collections}
            searchText={searchText}
            onSearchTextChange={setSearchText}
            sortMode={sortMode}
            onSortModeChange={setSortMode}
            selectedCollection={selectedCollection}
            onSelectCollection={setSelectedCollection}
            batchOverride={batchOverride}
            onBatchOverrideChange={setBatchOverride}
            onBulkSendToClient={onBulkSendToClient}
            activeClientName={activeClientName}
            downloadRouting={downloadRouting}
            sentKeys={sentKeys}
            batchSending={batchSending}
            compareBtnRef={compareBtnRef}
            onOpenCompare={() => setCompareOpen(true)}
            onCopyAllMagnets={onCopyAllMagnets}
            onExportTxt={onExportTxt}
            onClearAll={handleClearAllClick}
          />
        )}

        {/* Saved items list */}
        <div className="flex-1 min-h-0 flex flex-col">
          {savedTorrents.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center h-full py-12 px-4 gap-3 text-muted-foreground">
              <Bookmark className="h-8 w-8 opacity-40" aria-hidden="true" />
              <p className="text-sm font-semibold text-foreground/80">
                No saved torrents yet
              </p>
              <p className="text-xs max-w-xs">
                Click the bookmark icon on any search result to shortlist it
                here for easy comparison and batch export.
              </p>
            </div>
          ) : visibleTorrents.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              No saved torrents match the current filter.
            </div>
          ) : (
            <Virtuoso
              className="flex-1 h-full scrollbar-thin scrollbar-thumb-primary/20"
              data={visibleTorrents}
              overscan={200}
              computeItemKey={computeItemKey}
              itemContent={renderSavedItem}
            />
          )}
        </div>
      </ModalDialog>

      {compareOpen && (
        <Suspense fallback={null}>
          <CompareTorrentsModal
            open={compareOpen}
            onClose={() => setCompareOpen(false)}
            items={visibleTorrents}
            onCopy={(type, content) => {
              if (type === "magnet" || type === "source") {
                onCopySingle(type, content);
              }
            }}
            onSendToClient={onSendToClient}
            activeClientName={activeClientName}
            sendingKeys={sendingKeys}
            sentKeys={sentKeys}
            liveStatusByHash={liveStatusByHash}
            liveBadgeByHash={liveBadgeByHash}
            activeQualityProfile={resolvedQualityProfile}
            restoreFocusTo={[compareBtnRef, closeBtnRef]}
          />
        </Suspense>
      )}

      {inspectedItem && (
        <Suspense fallback={null}>
          <TorrentDetailsDrawer
            result={inspectedItem}
            onClose={() => setInspectedItem(null)}
            onCopy={(type, content) => {
              if (type === "magnet" || type === "source") {
                onCopySingle(type, content);
              }
            }}
            isSaved={true}
            onToggleSave={() => {
              onRemove(getResultKey(inspectedItem));
              setInspectedItem(null);
            }}
            onSendToClient={onSendToClient}
            activeClientName={activeClientName}
            downloadRouting={downloadRouting}
            sendingKeys={sendingKeys}
            sentKeys={sentKeys}
            liveStatusByHash={liveStatusByHash}
            liveBadgeByHash={liveBadgeByHash}
            activeQualityProfile={resolvedQualityProfile}
            restoreFocusTo={inspectRestoreEl}
          />
        </Suspense>
      )}
    </>
  );
}
