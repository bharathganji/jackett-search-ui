import { useEffect, useId, useRef, useState } from "react";

import {
  Bookmark,
  Check,
  Copy,
  Download,
  ExternalLink,
  HardDriveDownload,
  Info,
  Loader2,
  Magnet,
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

interface TorrentDetailsDrawerProps {
  result: JackettSearchResult | null;
  onClose: () => void;
  onCopy: (type: "magnet" | "source" | "infohash", content: string) => void;
  isSaved: boolean;
  onToggleSave: (result: JackettSearchResult) => void;
  onSendToClient?: ((result: JackettSearchResult) => void) | undefined;
  activeClientName?: string | undefined;
  sendingKeys?: Set<string> | undefined;
  sentKeys?: Set<string> | undefined;
  restoreFocusTo?: HTMLElement | null;
}

function formatSeedTime(seconds: number): string {
  if (seconds < 3600) {
    return `${Math.max(1, Math.round(seconds / 60))}m`;
  }
  const hours = seconds / 3600;
  if (hours < 48) {
    return `${Math.round(hours)}h`;
  }
  const days = Math.round((hours / 24) * 10) / 10;
  return `${days}d`;
}

function buildImdbUrl(imdb: string | number): string {
  const cleaned = String(imdb).trim();
  const id = cleaned.toLowerCase().startsWith("tt") ? cleaned : `tt${cleaned}`;
  return `https://www.imdb.com/title/${encodeURIComponent(id)}`;
}

export function TorrentDetailsDrawer({
  result,
  onClose,
  onCopy,
  isSaved,
  onToggleSave,
  onSendToClient,
  activeClientName,
  sendingKeys,
  sentKeys,
  restoreFocusTo,
}: TorrentDetailsDrawerProps) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const [copiedHash, setCopiedHash] = useState(false);
  const [copiedMagnet, setCopiedMagnet] = useState(false);
  const [selectedMirrorIndex, setSelectedMirrorIndex] = useState(0);
  const [posterFailed, setPosterFailed] = useState(false);

  useEffect(() => {
    setCopiedHash(false);
    setCopiedMagnet(false);
    setSelectedMirrorIndex(0);
    setPosterFailed(false);
  }, [result]);

  useEffect(() => {
    if (!result) return;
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
  }, [result, onClose, restoreFocusTo]);

  if (!result) return null;

  const mirrors = getResultMirrors(result);
  const activeMirror = mirrors[selectedMirrorIndex] ?? result;
  const activeRowId = getRowId(activeMirror);

  const magnetUri = getPrimaryMagnetUri(activeMirror);
  const downloadLink = getPrimaryDownloadLink(activeMirror);
  const proxiedDownloadLink = downloadLink
    ? buildProxiedTorrentUrl(downloadLink, activeMirror.Title)
    : null;
  const safeDetailsUrl = getSafeUrl(activeMirror.Details);
  const relativeAge = formatRelativeAge(activeMirror.PublishDate);
  const formattedDate = activeMirror.PublishDate
    ? new Date(activeMirror.PublishDate).toLocaleString()
    : null;
  const isFreeleech = activeMirror.DownloadVolumeFactor === 0;
  const isHalfLeech =
    activeMirror.DownloadVolumeFactor !== null &&
    activeMirror.DownloadVolumeFactor !== undefined &&
    activeMirror.DownloadVolumeFactor > 0 &&
    activeMirror.DownloadVolumeFactor < 1;

  const parsed = getParsedRelease(activeMirror);
  const isSending = sendingKeys?.has(activeRowId) ?? false;
  const isSent = sentKeys?.has(activeRowId) ?? false;
  const canSend = Boolean(onSendToClient && (magnetUri || downloadLink));

  const posterUrl = activeMirror.Poster ?? result.Poster ?? null;
  const imdb = activeMirror.Imdb ?? result.Imdb ?? null;
  const tmdb = activeMirror.TMDb ?? result.TMDb ?? null;
  const tvdb = activeMirror.TVDBId ?? result.TVDBId ?? null;
  const filesCount = activeMirror.Files ?? result.Files ?? null;
  const trackerType = activeMirror.TrackerType ?? result.TrackerType ?? null;
  const minRatio = activeMirror.MinimumRatio ?? result.MinimumRatio ?? null;
  const minSeedTime =
    activeMirror.MinimumSeedTime ?? result.MinimumSeedTime ?? null;
  const description = activeMirror.Description ?? result.Description ?? null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex flex-col w-full max-w-md h-full bg-background border-l border-border shadow-2xl animate-in slide-in-from-right duration-200"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border/60">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Info className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2
              id={titleId}
              className="text-xs font-bold uppercase tracking-widest text-muted-foreground"
            >
              Torrent Details
            </h2>
          </div>
          <Button
            ref={closeBtnRef}
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close torrent details drawer"
            className="h-9 w-9 rounded-full"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Title + Optional Poster */}
          <div className="flex gap-3.5 items-start">
            {posterUrl && !posterFailed && (
              <img
                src={posterUrl}
                alt={`Poster for ${activeMirror.Title}`}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setPosterFailed(true)}
                className="w-20 h-28 object-cover rounded-lg border border-border/60 shrink-0 bg-secondary/40"
              />
            )}
            <div className="space-y-2 min-w-0 flex-1">
              <h3 className="text-base font-bold text-foreground leading-snug break-words">
                {activeMirror.Title}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="secondary" className="text-xs font-semibold">
                  {activeMirror.IndexerId}
                </Badge>
                {trackerType && (
                  <Badge variant="outline" className="text-[11px] capitalize">
                    {trackerType}
                  </Badge>
                )}
                {activeMirror.CategoryDesc && (
                  <Badge variant="outline" className="text-xs">
                    {activeMirror.CategoryDesc}
                  </Badge>
                )}
                {activeMirror.Year && (
                  <Badge variant="outline" className="text-xs font-mono">
                    {activeMirror.Year}
                  </Badge>
                )}
                {parsed.badges.map((badge) => (
                  <Badge
                    key={badge}
                    variant="secondary"
                    className="text-[10px] font-mono bg-primary/10 text-primary"
                  >
                    {badge}
                  </Badge>
                ))}
                {isFreeleech && (
                  <Badge className="text-xs bg-emerald-600 text-white hover:bg-emerald-600">
                    Freeleech
                  </Badge>
                )}
                {isHalfLeech && (
                  <Badge className="text-xs bg-amber-600 text-white hover:bg-amber-600">
                    {Math.round((activeMirror.DownloadVolumeFactor ?? 0) * 100)}
                    % DL
                  </Badge>
                )}
                {activeMirror.UploadVolumeFactor &&
                  activeMirror.UploadVolumeFactor > 1 && (
                    <Badge
                      variant="outline"
                      className="text-xs text-primary border-primary/40"
                    >
                      {activeMirror.UploadVolumeFactor}x Upload
                    </Badge>
                  )}
              </div>
            </div>
          </div>

          {/* External Media Database Links */}
          {(imdb || tmdb !== null || tvdb !== null) && (
            <div className="flex flex-wrap items-center gap-2">
              {imdb && (
                <a
                  href={buildImdbUrl(imdb)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-secondary/30 hover:bg-secondary/70 px-2.5 py-1 text-xs font-semibold text-foreground transition-colors"
                >
                  IMDb
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
              {tmdb !== null && (
                <a
                  href={`https://www.themoviedb.org/movie/${tmdb}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-secondary/30 hover:bg-secondary/70 px-2.5 py-1 text-xs font-semibold text-foreground transition-colors"
                >
                  TMDb
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
              {tvdb !== null && (
                <a
                  href={`https://thetvdb.com/dereferrer/series/${tvdb}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-secondary/30 hover:bg-secondary/70 px-2.5 py-1 text-xs font-semibold text-foreground transition-colors"
                >
                  TVDB
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
          )}

          {/* Available Trackers (Multi-Indexer Mirror Comparison) */}
          {mirrors.length > 1 && (
            <section
              aria-label={`Available Trackers (${mirrors.length})`}
              className="space-y-2"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Available Trackers ({mirrors.length})
                </h4>
                <span className="text-[11px] text-muted-foreground">
                  Select a tracker to switch actions
                </span>
              </div>
              <div className="space-y-2">
                {mirrors.map((mirror, idx) => {
                  const isMirrorSelected = idx === selectedMirrorIndex;
                  const mirrorMagnet = getPrimaryMagnetUri(mirror);
                  const mirrorDownload = getPrimaryDownloadLink(mirror);
                  const mirrorProxiedDownload = mirrorDownload
                    ? buildProxiedTorrentUrl(mirrorDownload, mirror.Title)
                    : null;
                  const mirrorAge = formatRelativeAge(mirror.PublishDate);
                  const mirrorFl = mirror.DownloadVolumeFactor === 0;
                  const mirrorHalf =
                    mirror.DownloadVolumeFactor !== null &&
                    mirror.DownloadVolumeFactor !== undefined &&
                    mirror.DownloadVolumeFactor > 0 &&
                    mirror.DownloadVolumeFactor < 1;

                  return (
                    <div
                      key={`${getRowId(mirror)}-${idx}`}
                      className={`rounded-xl border p-3 transition-colors ${
                        isMirrorSelected
                          ? "border-primary bg-primary/5 shadow-xs"
                          : "border-border/60 bg-secondary/20 hover:border-border"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedMirrorIndex(idx)}
                          aria-pressed={isMirrorSelected}
                          className="text-left flex-1 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                        >
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-foreground truncate">
                              {mirror.IndexerId}
                            </span>
                            {mirrorFl && (
                              <span className="px-1.5 py-0 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold border border-emerald-500/30">
                                Freeleech
                              </span>
                            )}
                            {mirrorHalf && (
                              <span className="px-1.5 py-0 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                                {Math.round(
                                  (mirror.DownloadVolumeFactor ?? 0) * 100
                                )}
                                % DL
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] font-mono tabular-nums text-muted-foreground">
                            <span className="text-primary font-semibold">
                              {mirror.Seeders}
                            </span>{" "}
                            / {mirror.Leechers ?? "--"}
                            {mirrorAge ? ` · ${mirrorAge}` : ""}
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          {onSendToClient &&
                            (mirrorMagnet || mirrorDownload) && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 rounded-full text-primary hover:bg-primary/10"
                                aria-label={`Send ${mirror.IndexerId} mirror to ${activeClientName ?? "download client"}`}
                                onClick={() => onSendToClient(mirror)}
                              >
                                <HardDriveDownload
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                            )}
                          {mirrorMagnet && (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
                                aria-label={`Copy magnet from ${mirror.IndexerId}`}
                                onClick={() => onCopy("magnet", mirrorMagnet)}
                              >
                                <Copy
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                              <Button
                                asChild
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 rounded-full text-muted-foreground hover:text-primary"
                              >
                                <a
                                  href={mirrorMagnet}
                                  aria-label={`Open magnet from ${mirror.IndexerId}`}
                                >
                                  <Magnet
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </a>
                              </Button>
                            </>
                          )}
                          {mirrorProxiedDownload && (
                            <Button
                              asChild
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
                            >
                              <a
                                href={mirrorProxiedDownload}
                                download
                                aria-label={`Download torrent from ${mirror.IndexerId}`}
                              >
                                <Download
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </a>
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Key Stats Grid */}
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
              <dt className="text-muted-foreground font-medium">
                Seeds / Leechers
              </dt>
              <dd className="mt-1 text-sm font-bold font-mono tabular-nums text-foreground">
                <span className="text-primary">{activeMirror.Seeders}</span>
                <span className="mx-1 text-muted-foreground">/</span>
                <span>{activeMirror.Leechers ?? "--"}</span>
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
              <dt className="text-muted-foreground font-medium">Size</dt>
              <dd className="mt-1 text-sm font-bold font-mono tabular-nums text-foreground">
                {convertSizeToGB(activeMirror.Size)}
              </dd>
            </div>
            {formattedDate && (
              <div className="rounded-xl border border-border/60 bg-secondary/20 p-3 col-span-2">
                <dt className="text-muted-foreground font-medium">Published</dt>
                <dd className="mt-1 text-xs font-semibold text-foreground">
                  {formattedDate}{" "}
                  {relativeAge && (
                    <span className="text-muted-foreground font-normal">
                      ({relativeAge})
                    </span>
                  )}
                </dd>
              </div>
            )}
            {activeMirror.Grabs !== null &&
              activeMirror.Grabs !== undefined && (
                <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
                  <dt className="text-muted-foreground font-medium">Grabs</dt>
                  <dd className="mt-1 text-sm font-bold font-mono tabular-nums text-foreground">
                    {activeMirror.Grabs.toLocaleString()}
                  </dd>
                </div>
              )}
            {activeMirror.DownloadVolumeFactor !== null &&
              activeMirror.DownloadVolumeFactor !== undefined && (
                <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
                  <dt className="text-muted-foreground font-medium">
                    Volume Factors
                  </dt>
                  <dd className="mt-1 text-xs font-semibold font-mono text-foreground">
                    DL: {activeMirror.DownloadVolumeFactor}x · UL:{" "}
                    {activeMirror.UploadVolumeFactor ?? 1}x
                  </dd>
                </div>
              )}
            {filesCount !== null && (
              <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
                <dt className="text-muted-foreground font-medium">Files</dt>
                <dd className="mt-1 text-sm font-bold font-mono tabular-nums text-foreground">
                  {filesCount.toLocaleString()}
                </dd>
              </div>
            )}
            {minRatio !== null && (
              <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
                <dt className="text-muted-foreground font-medium">
                  Minimum Ratio
                </dt>
                <dd className="mt-1 text-sm font-bold font-mono tabular-nums text-foreground">
                  {minRatio}
                </dd>
              </div>
            )}
            {minSeedTime !== null && (
              <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
                <dt className="text-muted-foreground font-medium">
                  Min Seed Time
                </dt>
                <dd className="mt-1 text-sm font-bold font-mono tabular-nums text-foreground">
                  {formatSeedTime(minSeedTime)}
                </dd>
              </div>
            )}
          </dl>

          {/* Description */}
          {description && (
            <div className="rounded-xl border border-border/60 bg-secondary/20 p-3 space-y-1">
              <span className="text-xs font-semibold text-muted-foreground">
                Description
              </span>
              <p className="text-xs text-foreground/90 whitespace-pre-wrap break-words leading-relaxed">
                {description}
              </p>
            </div>
          )}

          {/* InfoHash with one-click copy */}
          {activeMirror.InfoHash && (
            <div className="rounded-xl border border-border/60 bg-secondary/20 p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">
                  InfoHash
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2.5 text-xs rounded-full"
                  onClick={() => {
                    onCopy("infohash", activeMirror.InfoHash!);
                    setCopiedHash(true);
                    setTimeout(() => setCopiedHash(false), 1500);
                  }}
                >
                  {copiedHash ? (
                    <>
                      <Check
                        className="h-3.5 w-3.5 mr-1 text-emerald-500"
                        aria-hidden="true"
                      />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                      Copy Hash
                    </>
                  )}
                </Button>
              </div>
              <code className="block text-[11px] font-mono break-all text-foreground/90 bg-background/80 rounded-lg px-2.5 py-2 border border-border/40">
                {activeMirror.InfoHash}
              </code>
            </div>
          )}
        </div>

        {/* Footer Action Buttons */}
        <div className="p-4 border-t border-border/60 bg-secondary/10 space-y-2">
          {canSend && onSendToClient && (
            <Button
              type="button"
              variant={isSent ? "secondary" : "default"}
              size="sm"
              disabled={isSending}
              className={`w-full rounded-full h-10 font-semibold ${
                isSent ? "bg-emerald-600 hover:bg-emerald-600 text-white" : ""
              }`}
              onClick={() => onSendToClient(activeMirror)}
            >
              {isSending ? (
                <Loader2
                  className="h-4 w-4 mr-1.5 animate-spin"
                  aria-hidden="true"
                />
              ) : isSent ? (
                <Check className="h-4 w-4 mr-1.5" aria-hidden="true" />
              ) : (
                <HardDriveDownload
                  className="h-4 w-4 mr-1.5"
                  aria-hidden="true"
                />
              )}
              {isSent
                ? `Queued in ${activeClientName ?? "download client"}`
                : `Send to ${activeClientName ?? "download client"}`}
            </Button>
          )}

          <div className="flex flex-wrap gap-2">
            {magnetUri && (
              <>
                <Button
                  type="button"
                  variant={canSend ? "outline" : "default"}
                  size="sm"
                  className="flex-1 min-w-[120px] rounded-full h-10 font-semibold"
                  onClick={() => {
                    onCopy("magnet", magnetUri);
                    setCopiedMagnet(true);
                    setTimeout(() => setCopiedMagnet(false), 1500);
                  }}
                >
                  {copiedMagnet ? (
                    <>
                      <Check className="h-4 w-4 mr-1.5" aria-hidden="true" />
                      Copied Magnet
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 mr-1.5" aria-hidden="true" />
                      Copy Magnet
                    </>
                  )}
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="flex-1 min-w-[120px] rounded-full h-10 font-semibold"
                >
                  <a href={magnetUri}>
                    <Magnet className="h-4 w-4 mr-1.5" aria-hidden="true" />
                    Open Magnet
                  </a>
                </Button>
              </>
            )}

            {proxiedDownloadLink && (
              <Button
                asChild
                variant={magnetUri || canSend ? "outline" : "default"}
                size="sm"
                className="flex-1 min-w-[140px] rounded-full h-10 font-semibold"
              >
                <a href={proxiedDownloadLink} download>
                  <Download className="h-4 w-4 mr-1.5" aria-hidden="true" />
                  Download .torrent
                </a>
              </Button>
            )}
          </div>

          <div className="flex gap-2">
            {safeDetailsUrl !== "#" && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="flex-1 rounded-full h-9 text-xs font-semibold"
              >
                <a
                  href={safeDetailsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink
                    className="h-3.5 w-3.5 mr-1.5"
                    aria-hidden="true"
                  />
                  Open Source
                </a>
              </Button>
            )}

            <Button
              type="button"
              variant={isSaved ? "secondary" : "outline"}
              size="sm"
              aria-pressed={isSaved}
              className="flex-1 rounded-full h-9 text-xs font-semibold"
              onClick={() => onToggleSave(result)}
            >
              <Bookmark
                className={`h-3.5 w-3.5 mr-1.5 ${isSaved ? "fill-current text-primary" : ""}`}
                aria-hidden="true"
              />
              {isSaved ? "Saved" : "Save"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
