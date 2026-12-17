import { useEffect, useId, useRef, useState } from "react";

import {
  Bookmark,
  Check,
  Copy,
  Download,
  ExternalLink,
  HardDriveDownload,
  Loader2,
  Magnet,
  Scale,
  Trash2,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { SavedTorrent } from "@/hooks/useSavedTorrents";
import { buildProxiedTorrentUrl } from "@/lib/api";
import {
  convertSizeToGB,
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getRowId,
} from "@/lib/searchUtils";
import { getSafeUrl } from "@/lib/utils";
import type { JackettSearchResult } from "@/types/search";

import { CompareTorrentsModal } from "./CompareTorrentsModal";

interface SavedTorrentsDrawerProps {
  open: boolean;
  onClose: () => void;
  savedTorrents: SavedTorrent[];
  onRemove: (savedKey: string) => void;
  onClearAll: () => void;
  onCopySingle: (type: "magnet" | "source", content: string) => void;
  onCopyAllMagnets: (items: JackettSearchResult[]) => void;
  onExportTxt: (items: JackettSearchResult[], filename?: string) => void;
  onSendToClient?: ((result: JackettSearchResult) => void) | undefined;
  onBulkSendToClient?: ((results: JackettSearchResult[]) => void) | undefined;
  activeClientName?: string | undefined;
  sendingKeys?: Set<string> | undefined;
  sentKeys?: Set<string> | undefined;
  restoreFocusTo?: HTMLElement | null;
}

export function SavedTorrentsDrawer({
  open,
  onClose,
  savedTorrents,
  onRemove,
  onClearAll,
  onCopySingle,
  onCopyAllMagnets,
  onExportTxt,
  onSendToClient,
  onBulkSendToClient,
  activeClientName,
  sendingKeys,
  sentKeys,
  restoreFocusTo,
}: SavedTorrentsDrawerProps) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const compareBtnRef = useRef<HTMLButtonElement>(null);
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      setCompareOpen(false);
      return;
    }
    closeBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !compareOpen) {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (!compareOpen) {
        restoreFocusTo?.focus();
      }
    };
  }, [open, onClose, restoreFocusTo, compareOpen]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
        onClick={onClose}
      />

      {/* Drawer panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex flex-col w-full max-w-md h-full bg-background border-l border-border shadow-2xl animate-in slide-in-from-right duration-200"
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
                Persisted locally across searches & tabs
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
          <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-b border-border/40 bg-secondary/20">
            {onBulkSendToClient && (
              <Button
                type="button"
                variant="default"
                size="sm"
                className="rounded-full h-8 px-3 text-xs font-semibold"
                onClick={() => onBulkSendToClient(savedTorrents)}
              >
                <HardDriveDownload
                  className="h-3.5 w-3.5 mr-1.5"
                  aria-hidden="true"
                />
                Send all to {activeClientName ?? "client"}
              </Button>
            )}
            {savedTorrents.length >= 2 && (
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
              onClick={() => onCopyAllMagnets(savedTorrents)}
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
                onExportTxt(savedTorrents, "jackett-saved-magnets.txt")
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
              onClick={onClearAll}
            >
              <Trash2 className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
              Clear all
            </Button>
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
          ) : (
            savedTorrents.map((item) => {
              const magnet = getPrimaryMagnetUri(item);
              const downloadUrl = getPrimaryDownloadLink(item);
              const proxiedDownloadUrl = downloadUrl
                ? buildProxiedTorrentUrl(downloadUrl, item.Title)
                : null;
              const detailsUrl = getSafeUrl(item.Details);
              const rowKey = getRowId(item);
              const isSending = sendingKeys?.has(rowKey) ?? false;
              const isSent = sentKeys?.has(rowKey) ?? false;

              return (
                <div
                  key={item.savedKey}
                  className="rounded-xl border border-border/60 bg-secondary/20 p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className="text-xs font-semibold text-foreground leading-snug line-clamp-2 break-words flex-1"
                      title={item.Title}
                    >
                      {item.Title}
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${item.Title} from saved`}
                      className="h-7 w-7 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
                      onClick={() => onRemove(item.savedKey)}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums text-muted-foreground">
                    <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold">
                      {item.Seeders} seeds
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-secondary/60 text-foreground/80">
                      {convertSizeToGB(item.Size)}
                    </span>
                    <span className="ml-auto font-sans font-semibold text-muted-foreground truncate max-w-[120px]">
                      {item.IndexerId}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {onSendToClient && (magnet || downloadUrl) && (
                      <Button
                        type="button"
                        variant={isSent ? "secondary" : "default"}
                        size="sm"
                        disabled={isSending}
                        className={`h-8 px-3 text-xs font-semibold rounded-full ${
                          isSent
                            ? "bg-emerald-600 hover:bg-emerald-600 text-white"
                            : ""
                        }`}
                        onClick={() => onSendToClient(item)}
                      >
                        {isSending ? (
                          <Loader2
                            className="h-3.5 w-3.5 mr-1 animate-spin"
                            aria-hidden="true"
                          />
                        ) : isSent ? (
                          <Check
                            className="h-3.5 w-3.5 mr-1"
                            aria-hidden="true"
                          />
                        ) : (
                          <HardDriveDownload
                            className="h-3.5 w-3.5 mr-1"
                            aria-hidden="true"
                          />
                        )}
                        {isSent ? "Queued" : "Send"}
                      </Button>
                    )}

                    {magnet ? (
                      <>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="h-8 px-3 text-xs font-semibold rounded-full flex-1"
                          onClick={() => onCopySingle("magnet", magnet)}
                        >
                          <Copy
                            className="h-3.5 w-3.5 mr-1.5"
                            aria-hidden="true"
                          />
                          Copy magnet
                        </Button>
                        <Button
                          asChild
                          variant="outline"
                          size="icon"
                          className="h-8 w-8 rounded-full shrink-0"
                        >
                          <a
                            href={magnet}
                            aria-label={`Open magnet link for ${item.Title}`}
                            title="Open in local torrent app"
                          >
                            <Magnet
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </a>
                        </Button>
                      </>
                    ) : proxiedDownloadUrl ? (
                      <Button
                        asChild
                        variant="secondary"
                        size="sm"
                        className="h-8 px-3 text-xs font-semibold rounded-full flex-1"
                      >
                        <a href={proxiedDownloadUrl} download>
                          <Download
                            className="h-3.5 w-3.5 mr-1.5"
                            aria-hidden="true"
                          />
                          Download .torrent
                        </a>
                      </Button>
                    ) : null}

                    {detailsUrl !== "#" && (
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-8 px-3 text-xs font-semibold rounded-full"
                      >
                        <a
                          href={detailsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open source page for ${item.Title}`}
                        >
                          <ExternalLink
                            className="h-3.5 w-3.5 mr-1"
                            aria-hidden="true"
                          />
                          Source
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {compareOpen && (
        <CompareTorrentsModal
          open={compareOpen}
          items={savedTorrents}
          onClose={() => setCompareOpen(false)}
          onCopy={onCopySingle}
          onSendToClient={onSendToClient}
          activeClientName={activeClientName}
          restoreFocusTo={compareBtnRef.current}
        />
      )}
    </div>
  );
}
