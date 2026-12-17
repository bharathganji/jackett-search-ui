import { useEffect, useId, useRef, useState } from "react";

import {
  Bookmark,
  Check,
  Copy,
  Download,
  ExternalLink,
  Info,
  Magnet,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  convertSizeToGB,
  formatRelativeAge,
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
} from "@/lib/searchUtils";
import { getSafeUrl } from "@/lib/utils";
import type { JackettSearchResult } from "@/types/search";

interface TorrentDetailsDrawerProps {
  result: JackettSearchResult | null;
  onClose: () => void;
  onCopy: (type: "magnet" | "source" | "infohash", content: string) => void;
  isSaved: boolean;
  onToggleSave: (result: JackettSearchResult) => void;
  restoreFocusTo?: HTMLElement | null;
}

export function TorrentDetailsDrawer({
  result,
  onClose,
  onCopy,
  isSaved,
  onToggleSave,
  restoreFocusTo,
}: TorrentDetailsDrawerProps) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const [copiedHash, setCopiedHash] = useState(false);
  const [copiedMagnet, setCopiedMagnet] = useState(false);

  useEffect(() => {
    setCopiedHash(false);
    setCopiedMagnet(false);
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

  const magnetUri = getPrimaryMagnetUri(result);
  const downloadLink = getPrimaryDownloadLink(result);
  const safeDetailsUrl = getSafeUrl(result.Details);
  const relativeAge = formatRelativeAge(result.PublishDate);
  const formattedDate = result.PublishDate
    ? new Date(result.PublishDate).toLocaleString()
    : null;
  const isFreeleech = result.DownloadVolumeFactor === 0;
  const isHalfLeech =
    result.DownloadVolumeFactor !== null &&
    result.DownloadVolumeFactor !== undefined &&
    result.DownloadVolumeFactor > 0 &&
    result.DownloadVolumeFactor < 1;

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
          <div className="space-y-2.5">
            <h3 className="text-base font-bold text-foreground leading-snug break-words">
              {result.Title}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="secondary" className="text-xs font-semibold">
                {result.IndexerId}
              </Badge>
              {result.CategoryDesc && (
                <Badge variant="outline" className="text-xs">
                  {result.CategoryDesc}
                </Badge>
              )}
              {result.Year && (
                <Badge variant="outline" className="text-xs font-mono">
                  {result.Year}
                </Badge>
              )}
              {isFreeleech && (
                <Badge className="text-xs bg-emerald-600 text-white hover:bg-emerald-600">
                  Freeleech
                </Badge>
              )}
              {isHalfLeech && (
                <Badge className="text-xs bg-amber-600 text-white hover:bg-amber-600">
                  {Math.round((result.DownloadVolumeFactor ?? 0) * 100)}% DL
                </Badge>
              )}
              {result.UploadVolumeFactor && result.UploadVolumeFactor > 1 && (
                <Badge
                  variant="outline"
                  className="text-xs text-primary border-primary/40"
                >
                  {result.UploadVolumeFactor}x Upload
                </Badge>
              )}
            </div>
          </div>

          {/* Key Stats Grid */}
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
              <dt className="text-muted-foreground font-medium">
                Seeds / Leechers
              </dt>
              <dd className="mt-1 text-sm font-bold font-mono tabular-nums text-foreground">
                <span className="text-primary">{result.Seeders}</span>
                <span className="mx-1 text-muted-foreground">/</span>
                <span>{result.Leechers ?? "--"}</span>
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
              <dt className="text-muted-foreground font-medium">Size</dt>
              <dd className="mt-1 text-sm font-bold font-mono tabular-nums text-foreground">
                {convertSizeToGB(result.Size)}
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
            {result.Grabs !== null && result.Grabs !== undefined && (
              <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
                <dt className="text-muted-foreground font-medium">Grabs</dt>
                <dd className="mt-1 text-sm font-bold font-mono tabular-nums text-foreground">
                  {result.Grabs.toLocaleString()}
                </dd>
              </div>
            )}
            {result.DownloadVolumeFactor !== null &&
              result.DownloadVolumeFactor !== undefined && (
                <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
                  <dt className="text-muted-foreground font-medium">
                    Volume Factors
                  </dt>
                  <dd className="mt-1 text-xs font-semibold font-mono text-foreground">
                    DL: {result.DownloadVolumeFactor}x · UL:{" "}
                    {result.UploadVolumeFactor ?? 1}x
                  </dd>
                </div>
              )}
          </dl>

          {/* InfoHash with one-click copy */}
          {result.InfoHash && (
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
                    onCopy("infohash", result.InfoHash!);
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
                {result.InfoHash}
              </code>
            </div>
          )}
        </div>

        {/* Footer Action Buttons */}
        <div className="p-4 border-t border-border/60 bg-secondary/10 space-y-2">
          <div className="flex flex-wrap gap-2">
            {magnetUri && (
              <Button
                type="button"
                variant="default"
                size="sm"
                className="flex-1 min-w-[140px] rounded-full h-10 font-semibold"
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
                    <Magnet className="h-4 w-4 mr-1.5" aria-hidden="true" />
                    Copy Magnet
                  </>
                )}
              </Button>
            )}

            {downloadLink && (
              <Button
                asChild
                variant={magnetUri ? "outline" : "default"}
                size="sm"
                className="flex-1 min-w-[140px] rounded-full h-10 font-semibold"
              >
                <a
                  href={downloadLink}
                  target="_blank"
                  rel="noopener noreferrer"
                >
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
