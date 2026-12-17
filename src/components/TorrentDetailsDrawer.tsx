import { useCallback, useEffect, useId, useRef, useState } from "react";

import { ExternalLink, Info, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useSafeTimers } from "@/hooks/useSafeTimers";
import { buildProxiedTorrentUrl } from "@/lib/api";
import {
  getParsedRelease,
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getResultMirrors,
  getRowId,
} from "@/lib/searchUtils";
import { getSafeUrl } from "@/lib/utils";
import type { JackettSearchResult } from "@/types/search";

import { DetailsFooterActions } from "./details/DetailsFooterActions";
import { InfoHashCard } from "./details/InfoHashCard";
import { TorrentStatsGrid } from "./details/TorrentStatsGrid";
import { TrackerMirrorsList } from "./details/TrackerMirrorsList";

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
  const { schedule, clearAll } = useSafeTimers();
  const [copiedHash, setCopiedHash] = useState(false);
  const [copiedMagnet, setCopiedMagnet] = useState(false);
  const [selectedMirrorIndex, setSelectedMirrorIndex] = useState(0);
  const [posterFailed, setPosterFailed] = useState(false);

  useEffect(() => {
    clearAll();
    setCopiedHash(false);
    setCopiedMagnet(false);
    setSelectedMirrorIndex(0);
    setPosterFailed(false);
  }, [clearAll, result]);

  const handleCopyHash = useCallback(
    (hash: string) => {
      onCopy("infohash", hash);
      setCopiedHash(true);
      schedule("copiedHash", () => setCopiedHash(false), 1500);
    },
    [onCopy, schedule]
  );

  const handleCopyMagnet = useCallback(
    (magnet: string) => {
      onCopy("magnet", magnet);
      setCopiedMagnet(true);
      schedule("copiedMagnet", () => setCopiedMagnet(false), 1500);
    },
    [onCopy, schedule]
  );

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
    <ModalDialog
      open={Boolean(result)}
      onClose={onClose}
      labelledBy={titleId}
      initialFocusRef={closeBtnRef}
      restoreFocusTo={restoreFocusTo}
      containerClassName="justify-end items-stretch p-0"
      backdropClassName="bg-black/40 backdrop-blur-[1px]"
      panelClassName="flex flex-col w-full max-w-md h-full bg-background border-l border-border shadow-2xl animate-in slide-in-from-right duration-200"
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
                  variant="info"
                  className="text-[10px] font-mono"
                >
                  {badge}
                </Badge>
              ))}
              {isFreeleech && (
                <Badge variant="success" className="text-xs">
                  Freeleech
                </Badge>
              )}
              {isHalfLeech && (
                <Badge variant="warning" className="text-xs">
                  {Math.round((activeMirror.DownloadVolumeFactor ?? 0) * 100)}%
                  DL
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

        <TrackerMirrorsList
          mirrors={mirrors}
          selectedMirrorIndex={selectedMirrorIndex}
          onSelectMirror={setSelectedMirrorIndex}
          onCopy={onCopy}
          onSendToClient={onSendToClient}
          activeClientName={activeClientName}
        />

        <TorrentStatsGrid
          activeMirror={activeMirror}
          filesCount={filesCount}
          minRatio={minRatio}
          minSeedTime={minSeedTime}
          description={description}
        />

        {activeMirror.InfoHash && (
          <InfoHashCard
            infoHash={activeMirror.InfoHash}
            copied={copiedHash}
            onCopyHash={() => handleCopyHash(activeMirror.InfoHash!)}
          />
        )}
      </div>

      <DetailsFooterActions
        result={result}
        activeMirror={activeMirror}
        magnetUri={magnetUri}
        proxiedDownloadLink={proxiedDownloadLink}
        safeDetailsUrl={safeDetailsUrl}
        canSend={canSend}
        isSending={isSending}
        isSent={isSent}
        copiedMagnet={copiedMagnet}
        isSaved={isSaved}
        activeClientName={activeClientName}
        onSendToClient={onSendToClient}
        onCopyMagnet={handleCopyMagnet}
        onToggleSave={onToggleSave}
      />
    </ModalDialog>
  );
}
