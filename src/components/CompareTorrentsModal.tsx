import { useEffect, useId, useRef } from "react";

import {
  Copy,
  Download,
  ExternalLink,
  HardDriveDownload,
  Magnet,
  Scale,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buildProxiedTorrentUrl } from "@/lib/api";
import {
  convertSizeToGB,
  formatRelativeAge,
  getParsedRelease,
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getResultMirrors,
  getRowId,
} from "@/lib/searchUtils";
import { getSafeUrl } from "@/lib/utils";
import type { JackettSearchResult } from "@/types/search";

const MAX_COMPARE_ITEMS = 4;

interface CompareTorrentsModalProps {
  open: boolean;
  items: JackettSearchResult[];
  onClose: () => void;
  onCopy: (type: "magnet" | "source", content: string) => void;
  onSendToClient?: ((result: JackettSearchResult) => void) | undefined;
  activeClientName?: string | undefined;
  restoreFocusTo?: HTMLElement | null;
}

function formatVolumeFactor(result: JackettSearchResult): string {
  const dl = result.DownloadVolumeFactor;
  const ul = result.UploadVolumeFactor;
  if (dl === 0) {
    return ul && ul > 1 ? `Freeleech · ${ul}x UL` : "Freeleech";
  }
  if (dl !== null && dl !== undefined) {
    const dlLabel = dl < 1 ? `${Math.round(dl * 100)}% DL` : `${dl}x DL`;
    return ul && ul > 1 ? `${dlLabel} · ${ul}x UL` : dlLabel;
  }
  return "--";
}

export function CompareTorrentsModal({
  open,
  items,
  onClose,
  onCopy,
  onSendToClient,
  activeClientName,
  restoreFocusTo,
}: CompareTorrentsModalProps) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      restoreFocusTo?.focus();
    };
  }, [open, onClose, restoreFocusTo]);

  if (!open || items.length < 2) return null;

  const displayedItems = items.slice(0, MAX_COMPARE_ITEMS);
  const wasCapped = items.length > MAX_COMPARE_ITEMS;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex flex-col w-full max-w-5xl max-h-[90dvh] rounded-2xl border border-border bg-background shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Scale className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id={titleId}
                className="text-base font-bold text-foreground leading-tight"
              >
                Compare Torrents ({displayedItems.length})
              </h2>
              {wasCapped && (
                <p className="text-xs text-muted-foreground">
                  Showing first {MAX_COMPARE_ITEMS} of {items.length} selected
                  releases
                </p>
              )}
            </div>
          </div>

          <Button
            ref={closeBtnRef}
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close comparison modal"
            className="h-9 w-9 rounded-full"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Scrollable Comparison Table */}
        <div className="flex-1 overflow-auto p-4 sm:p-5">
          <table className="w-full min-w-[600px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-border/60">
                <th className="w-32 py-2.5 pr-3 text-left font-bold uppercase tracking-wider text-muted-foreground align-top">
                  Attribute
                </th>
                {displayedItems.map((item, idx) => (
                  <th
                    key={`${getRowId(item)}-${idx}`}
                    className="py-2.5 px-3 text-left font-bold text-foreground align-top min-w-[180px]"
                  >
                    <p
                      className="text-xs font-bold leading-snug line-clamp-3 break-words"
                      title={item.Title}
                    >
                      {item.Title}
                    </p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              <tr>
                <th className="py-2.5 pr-3 text-left font-semibold text-muted-foreground">
                  Seeds / Leechers
                </th>
                {displayedItems.map((item, idx) => (
                  <td
                    key={`seeds-${idx}`}
                    className="py-2.5 px-3 font-mono tabular-nums"
                  >
                    <span className="font-bold text-primary">
                      {item.Seeders}
                    </span>
                    <span className="mx-1 text-muted-foreground">/</span>
                    <span className="text-muted-foreground">
                      {item.Leechers ?? "--"}
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <th className="py-2.5 pr-3 text-left font-semibold text-muted-foreground">
                  Size
                </th>
                {displayedItems.map((item, idx) => (
                  <td
                    key={`size-${idx}`}
                    className="py-2.5 px-3 font-mono tabular-nums font-semibold text-foreground"
                  >
                    {convertSizeToGB(item.Size)}
                  </td>
                ))}
              </tr>
              <tr>
                <th className="py-2.5 pr-3 text-left font-semibold text-muted-foreground">
                  Age
                </th>
                {displayedItems.map((item, idx) => (
                  <td
                    key={`age-${idx}`}
                    className="py-2.5 px-3 font-mono tabular-nums text-muted-foreground"
                  >
                    {formatRelativeAge(item.PublishDate) ?? "--"}
                  </td>
                ))}
              </tr>
              <tr>
                <th className="py-2.5 pr-3 text-left font-semibold text-muted-foreground">
                  Grabs
                </th>
                {displayedItems.map((item, idx) => (
                  <td
                    key={`grabs-${idx}`}
                    className="py-2.5 px-3 font-mono tabular-nums text-muted-foreground"
                  >
                    {item.Grabs !== null && item.Grabs !== undefined
                      ? item.Grabs.toLocaleString()
                      : "--"}
                  </td>
                ))}
              </tr>
              <tr>
                <th className="py-2.5 pr-3 text-left font-semibold text-muted-foreground">
                  Volume Factors
                </th>
                {displayedItems.map((item, idx) => (
                  <td key={`vol-${idx}`} className="py-2.5 px-3">
                    {item.DownloadVolumeFactor === 0 ? (
                      <Badge className="text-[11px] bg-emerald-600 text-white hover:bg-emerald-600">
                        {formatVolumeFactor(item)}
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground font-mono">
                        {formatVolumeFactor(item)}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <th className="py-2.5 pr-3 text-left font-semibold text-muted-foreground">
                  Indexer
                </th>
                {displayedItems.map((item, idx) => {
                  const mirrorCount = getResultMirrors(item).length;
                  return (
                    <td key={`indexer-${idx}`} className="py-2.5 px-3">
                      <span className="font-semibold text-foreground">
                        {item.IndexerId}
                      </span>
                      {mirrorCount > 1 && (
                        <span className="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">
                          +{mirrorCount - 1}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <th className="py-2.5 pr-3 text-left font-semibold text-muted-foreground">
                  Release Tags
                </th>
                {displayedItems.map((item, idx) => {
                  const parsed = getParsedRelease(item);
                  return (
                    <td key={`tags-${idx}`} className="py-2.5 px-3">
                      {parsed.badges.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {parsed.badges.map((badge) => (
                            <span
                              key={badge}
                              className="px-1.5 py-0.5 rounded bg-secondary text-[10px] font-semibold text-foreground/90"
                            >
                              {badge}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">--</span>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <th className="py-3 pr-3 text-left font-semibold text-muted-foreground align-top">
                  Actions
                </th>
                {displayedItems.map((item, idx) => {
                  const magnet = getPrimaryMagnetUri(item);
                  const downloadUrl = getPrimaryDownloadLink(item);
                  const proxiedUrl = downloadUrl
                    ? buildProxiedTorrentUrl(downloadUrl, item.Title)
                    : null;
                  const safeDetails = getSafeUrl(item.Details);

                  return (
                    <td key={`actions-${idx}`} className="py-3 px-3 align-top">
                      <div className="flex flex-col gap-1.5">
                        {onSendToClient && (magnet || downloadUrl) && (
                          <Button
                            type="button"
                            variant="default"
                            size="sm"
                            className="h-8 px-3 rounded-full text-xs font-semibold justify-start"
                            onClick={() => onSendToClient(item)}
                          >
                            <HardDriveDownload
                              className="h-3.5 w-3.5 mr-1.5"
                              aria-hidden="true"
                            />
                            {activeClientName
                              ? `Send to ${activeClientName}`
                              : "Send to client"}
                          </Button>
                        )}
                        {magnet && (
                          <div className="flex gap-1.5">
                            <Button
                              type="button"
                              variant={onSendToClient ? "outline" : "default"}
                              size="sm"
                              className="h-8 px-2.5 rounded-full text-xs font-semibold flex-1"
                              onClick={() => onCopy("magnet", magnet)}
                            >
                              <Copy
                                className="h-3 w-3 mr-1"
                                aria-hidden="true"
                              />
                              Copy
                            </Button>
                            <Button
                              asChild
                              variant="outline"
                              size="sm"
                              className="h-8 px-2.5 rounded-full text-xs font-semibold"
                            >
                              <a
                                href={magnet}
                                aria-label={`Open magnet link for ${item.Title}`}
                              >
                                <Magnet
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </a>
                            </Button>
                          </div>
                        )}
                        {proxiedUrl && (
                          <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="h-8 px-3 rounded-full text-xs font-semibold justify-start"
                          >
                            <a
                              href={proxiedUrl}
                              download
                              aria-label={`Download .torrent for ${item.Title}`}
                            >
                              <Download
                                className="h-3.5 w-3.5 mr-1.5"
                                aria-hidden="true"
                              />
                              .torrent
                            </a>
                          </Button>
                        )}
                        {safeDetails !== "#" && (
                          <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className="h-8 px-3 rounded-full text-xs font-semibold justify-start"
                          >
                            <a
                              href={safeDetails}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <ExternalLink
                                className="h-3.5 w-3.5 mr-1.5"
                                aria-hidden="true"
                              />
                              Source
                            </a>
                          </Button>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
