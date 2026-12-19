import {
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Bookmark,
  Copy,
  Download,
  HardDriveDownload,
  Loader2,
  Scale,
  Trash2,
  X,
} from "lucide-react";

import { SavedTorrentCard } from "@/components/downloads/SavedTorrentCard";
import { BatchRoutingPreviewControl } from "@/components/downloads/SendDestinationOverride";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Select } from "@/components/ui/select";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type { SavedTorrent } from "@/hooks/useSavedTorrents";
import type { DownloadSendResponse, DownloadTorrentItem } from "@/lib/api";
import type {
  BatchSendOverride,
  DownloadRoutingContext,
  DownloadSendOverride,
} from "@/lib/downloadRouting";
import { filterAndSortSavedTorrents } from "@/lib/searchActionHelpers";
import { getResultKey, parseSizeBytes } from "@/lib/searchUtils";
import type { JackettSearchResult } from "@/types/search";

import { CompareTorrentsModal } from "./CompareTorrentsModal";
import { TorrentDetailsDrawer } from "./TorrentDetailsDrawer";

type SavedSortMode = "newest" | "seeders" | "size" | "title";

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
  batchSending?: boolean | undefined;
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
  batchSending = false,
  restoreFocusTo,
}: SavedTorrentsDrawerProps) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const compareBtnRef = useRef<HTMLButtonElement>(null);
  const removeBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [inspectedItem, setInspectedItem] =
    useState<JackettSearchResult | null>(null);
  const [inspectRestoreEl, setInspectRestoreEl] = useState<HTMLElement | null>(
    null
  );
  const [searchText, setSearchText] = useState("");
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
        searchText,
        selectedCollection,
        sortMode,
        parseSizeBytes
      ),
    [savedTorrents, searchText, selectedCollection, sortMode]
  );

  if (!open) return null;

  const handleClearAllClick = () => {
    onClearAll();
    restoreFocus(() => closeBtnRef.current);
  };

  const handleRemoveItemClick = (savedKey: string, index: number) => {
    onRemove(savedKey);
    restoreFocus(() => {
      const remaining = removeBtnRefs.current.filter(
        (el): el is HTMLButtonElement => Boolean(el && el.isConnected)
      );
      if (remaining.length > 0) {
        return remaining[Math.min(index, remaining.length - 1)] ?? null;
      }
      return closeBtnRef.current;
    });
  };

  removeBtnRefs.current.length = visibleTorrents.length;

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
        panelClassName="flex flex-col w-full max-w-md h-full bg-background border-l border-border shadow-2xl animate-in slide-in-from-right duration-200"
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
          <div className="space-y-2.5 px-5 py-3 border-b border-border/40 bg-secondary/20">
            <div className="flex flex-wrap items-center gap-2">
              {onBulkSendToClient && (
                <>
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    disabled={batchSending || visibleTorrents.length === 0}
                    aria-busy={batchSending || undefined}
                    className="rounded-full h-8 px-3 text-xs font-semibold"
                    onClick={() => {
                      const unsent = sentKeys
                        ? visibleTorrents.filter(
                            (item) => !sentKeys.has(getResultKey(item))
                          )
                        : visibleTorrents;
                      const targets =
                        unsent.length > 0 ? unsent : visibleTorrents;
                      if (batchOverride) {
                        onBulkSendToClient(targets, batchOverride);
                      } else {
                        onBulkSendToClient(targets);
                      }
                    }}
                  >
                    {batchSending ? (
                      <Loader2
                        className="h-3.5 w-3.5 mr-1.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <HardDriveDownload
                        className="h-3.5 w-3.5 mr-1.5"
                        aria-hidden="true"
                      />
                    )}
                    {batchSending
                      ? `Sending to ${activeClientName ?? "client"}...`
                      : `Send all to ${activeClientName ?? "client"}`}
                  </Button>
                  {downloadRouting && visibleTorrents.length > 0 && (
                    <BatchRoutingPreviewControl
                      results={visibleTorrents}
                      activeClient={downloadRouting.activeClient}
                      prefs={downloadRouting.prefs}
                      routingRules={downloadRouting.routingRules}
                      batchOverride={batchOverride}
                      onBatchOverrideChange={setBatchOverride}
                      align="left"
                    />
                  )}
                </>
              )}
              {visibleTorrents.length >= 2 && (
                <Button
                  ref={compareBtnRef}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-full h-8 px-3 text-xs font-semibold"
                  onClick={() => setCompareOpen(true)}
                >
                  <Scale className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                  Compare
                </Button>
              )}
              <Button
                type="button"
                variant={onBulkSendToClient ? "outline" : "default"}
                size="sm"
                className="rounded-full h-8 px-3 text-xs font-semibold"
                onClick={() => onCopyAllMagnets(visibleTorrents)}
              >
                <Copy className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                Copy all magnets
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full h-8 px-3 text-xs font-semibold"
                onClick={() =>
                  onExportTxt(visibleTorrents, "jackett-saved-magnets.txt")
                }
              >
                <Download className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                Export .txt
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="rounded-full h-8 px-3 text-xs font-semibold text-destructive hover:bg-destructive/10 ml-auto"
                onClick={handleClearAllClick}
              >
                <Trash2 className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                Clear all
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <Input
                size="sm"
                placeholder="Filter saved torrents..."
                aria-label="Filter saved torrents"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className="flex-1"
              />
              <Select
                size="sm"
                aria-label="Sort saved torrents"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SavedSortMode)}
                className="px-2"
              >
                <option value="newest">Newest</option>
                <option value="seeders">Most seeds</option>
                <option value="size">Largest</option>
                <option value="title">Title A–Z</option>
              </Select>
            </div>

            {collections.length > 0 && (
              <div
                role="group"
                aria-label="Filter by collection"
                className="flex flex-wrap items-center gap-1"
              >
                <button
                  type="button"
                  aria-pressed={selectedCollection === null}
                  onClick={() => setSelectedCollection(null)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border transition-colors ${
                    selectedCollection === null
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background text-muted-foreground border-border/70 hover:text-foreground"
                  }`}
                >
                  All ({savedTorrents.length})
                </button>
                {collections.map((col) => (
                  <button
                    key={col}
                    type="button"
                    aria-pressed={selectedCollection === col}
                    onClick={() =>
                      setSelectedCollection((prev) =>
                        prev === col ? null : col
                      )
                    }
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border transition-colors ${
                      selectedCollection === col
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-muted-foreground border-border/70 hover:text-foreground"
                    }`}
                  >
                    {col}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Saved items list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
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
            visibleTorrents.map((item, index) => (
              <SavedTorrentCard
                key={item.savedKey}
                item={item}
                removeButtonRef={(el) => {
                  removeBtnRefs.current[index] = el;
                }}
                onRemove={() => handleRemoveItemClick(item.savedKey, index)}
                onCopySingle={onCopySingle}
                onSendToClient={onSendToClient}
                onInspectDetails={(res, el) => {
                  setInspectRestoreEl(el);
                  setInspectedItem(res);
                }}
                onUpdateMeta={onUpdateMeta}
                activeClientName={activeClientName}
                sendingKeys={sendingKeys}
                sentKeys={sentKeys}
                liveStatusByHash={liveStatusByHash}
              />
            ))
          )}
        </div>
      </ModalDialog>

      {compareOpen && (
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
          restoreFocusTo={compareBtnRef.current}
        />
      )}

      {inspectedItem && (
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
          restoreFocusTo={inspectRestoreEl}
        />
      )}
    </>
  );
}
