import {
  type KeyboardEvent,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { Info, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useSafeTimers } from "@/hooks/useSafeTimers";
import { useTorrentInspect } from "@/hooks/useTorrentInspect";
import { type DownloadTorrentItem, buildProxiedTorrentUrl } from "@/lib/api";
import type {
  DownloadRoutingContext,
  DownloadSendOverride,
} from "@/lib/downloadRouting";
import { getLiveDownloadStatus } from "@/lib/downloadStatus";
import {
  getParsedRelease,
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getResultKey,
  getResultMirrors,
} from "@/lib/searchUtils";
import { getSafeUrl } from "@/lib/utils";
import {
  type JackettSearchResult,
  type StructuredSearchParams,
  normalizeImdbId,
} from "@/types/search";

import { DetailsFooterActions } from "./details/DetailsFooterActions";
import { InfoHashCard } from "./details/InfoHashCard";
import { TorrentDetailsTabBar } from "./details/TorrentDetailsTabBar";
import { TorrentExternalLinks } from "./details/TorrentExternalLinks";
import { TorrentStatsGrid } from "./details/TorrentStatsGrid";
import { TrackerMirrorsList } from "./details/TrackerMirrorsList";

const TorrentFilesTab = lazy(() =>
  import("./details/TorrentFilesTab").then((m) => ({
    default: m.TorrentFilesTab,
  }))
);

interface TorrentDetailsDrawerProps {
  result: JackettSearchResult | null;
  onClose: () => void;
  onCopy: (type: "magnet" | "source" | "infohash", content: string) => void;
  isSaved: boolean;
  onToggleSave: (result: JackettSearchResult) => void;
  onSendToClient?:
    | ((
        result: JackettSearchResult,
        keyOverride?: string,
        sendOverride?: DownloadSendOverride
      ) => void)
    | undefined;
  activeClientName?: string | undefined;
  downloadRouting?: DownloadRoutingContext | undefined;
  sendingKeys?: Set<string> | undefined;
  sentKeys?: Set<string> | undefined;
  liveStatusByHash?: ReadonlyMap<string, DownloadTorrentItem> | undefined;
  onPivotMediaSearch?: ((params: StructuredSearchParams) => void) | undefined;
  onFilterReleaseGroup?: ((group: string) => void) | undefined;
  restoreFocusTo?: HTMLElement | null;
}

function buildImdbUrl(imdb: string | number): string | null {
  const id = normalizeImdbId(imdb);
  return id ? `https://www.imdb.com/title/${encodeURIComponent(id)}` : null;
}

export function TorrentDetailsDrawer(props: TorrentDetailsDrawerProps) {
  const {
    result,
    onClose,
    onCopy,
    isSaved,
    onToggleSave,
    onSendToClient,
    activeClientName,
    downloadRouting,
    sendingKeys,
    sentKeys,
    liveStatusByHash,
    onPivotMediaSearch,
    onFilterReleaseGroup,
    restoreFocusTo,
  } = props;
  const titleId = useId();
  const tabsPrefix = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const overviewTabRef = useRef<HTMLButtonElement>(null);
  const filesTabRef = useRef<HTMLButtonElement>(null);
  const { schedule, clearAll } = useSafeTimers();
  const [copiedHash, setCopiedHash] = useState(false);
  const [copiedMagnet, setCopiedMagnet] = useState(false);
  const [selectedMirrorIndex, setSelectedMirrorIndex] = useState(0);
  const [posterFailed, setPosterFailed] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "files">("overview");

  useEffect(() => {
    clearAll();
    setCopiedHash(false);
    setCopiedMagnet(false);
    setSelectedMirrorIndex(0);
    setPosterFailed(false);
    setActiveTab("overview");
  }, [clearAll, result]);

  const activeDownloadLinkForHook = result
    ? getPrimaryDownloadLink(
        getResultMirrors(result)[selectedMirrorIndex] ?? result
      )
    : null;
  const inspectState = useTorrentInspect(
    activeDownloadLinkForHook,
    Boolean(result) && activeTab === "files"
  );

  const handleTabKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>) => {
      if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
      e.preventDefault();
      setActiveTab((prev) => {
        const next =
          e.key === "Home"
            ? "overview"
            : e.key === "End"
              ? "files"
              : prev === "overview"
                ? "files"
                : "overview";
        (next === "overview" ? overviewTabRef : filesTabRef).current?.focus();
        return next;
      });
    },
    []
  );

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
  const activeResultKey = getResultKey(activeMirror);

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
  const isSending = sendingKeys?.has(activeResultKey) ?? false;
  const isSent = sentKeys?.has(activeResultKey) ?? false;
  const liveStatus = getLiveDownloadStatus(activeMirror, liveStatusByHash);
  const canSend = Boolean(onSendToClient && (magnetUri || downloadLink));

  const posterUrl = activeMirror.Poster ?? result.Poster ?? null;
  const imdb = activeMirror.Imdb ?? result.Imdb ?? null;
  const normalizedImdb = imdb !== null ? normalizeImdbId(imdb) : null;
  const imdbUrl = normalizedImdb ? buildImdbUrl(normalizedImdb) : null;
  const tmdb = activeMirror.TMDb ?? result.TMDb ?? null;
  const tvdb = activeMirror.TVDBId ?? result.TVDBId ?? null;
  const filesCount = activeMirror.Files ?? result.Files ?? null;
  const trackerType = activeMirror.TrackerType ?? result.TrackerType ?? null;
  const minRatio = activeMirror.MinimumRatio ?? result.MinimumRatio ?? null;
  const minSeedTime =
    activeMirror.MinimumSeedTime ?? result.MinimumSeedTime ?? null;
  const description = activeMirror.Description ?? result.Description ?? null;
  const genres = activeMirror.Genres ?? result.Genres ?? [];
  const tags = activeMirror.Tags ?? result.Tags ?? [];
  const commentsUrl = getSafeUrl(
    activeMirror.Comments ?? result.Comments ?? null
  );

  const isTv = Boolean(
    tvdb !== null ||
    (activeMirror.Category ?? []).some((c) => c >= 5000 && c < 6000) ||
    (activeMirror.CategoryDesc ?? "").toLowerCase().includes("tv") ||
    parsed.seasonNumber !== null ||
    parsed.isEpisode ||
    parsed.isSeasonPack
  );

  const handlePivotSearch = () => {
    if (!onPivotMediaSearch) return;
    const pivotParams: StructuredSearchParams = {
      searchType: isTv ? "tvsearch" : "movie",
      imdbId: normalizedImdb ?? "",
      tmdbId: tmdb !== null ? String(tmdb) : "",
      tvdbId: tvdb !== null ? String(tvdb) : "",
      season: parsed.seasonNumber !== null ? String(parsed.seasonNumber) : "",
      ep: "",
      year: activeMirror.Year ? String(activeMirror.Year) : "",
    };
    onClose();
    onPivotMediaSearch(pivotParams);
  };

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

      <TorrentDetailsTabBar
        activeTab={activeTab}
        tabsPrefix={tabsPrefix}
        filesCount={filesCount}
        overviewTabRef={overviewTabRef}
        filesTabRef={filesTabRef}
        onSelectTab={setActiveTab}
        onTabKeyDown={handleTabKeyDown}
      />

      {/* Body */}
      <div
        id={`${tabsPrefix}-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`${tabsPrefix}-tab-${activeTab}`}
        className="flex-1 overflow-y-auto p-5 space-y-5"
      >
        {activeTab === "files" ? (
          <Suspense
            fallback={
              <div className="py-10 text-center text-xs text-muted-foreground">
                Loading files inspector...
              </div>
            }
          >
            <TorrentFilesTab
              key={activeDownloadLinkForHook ?? activeResultKey}
              loading={inspectState.loading}
              error={inspectState.error}
              data={inspectState.data}
              hasTorrentLink={Boolean(downloadLink)}
              fallbackTitle={activeMirror.Title}
              fallbackInfoHash={activeMirror.InfoHash ?? null}
              onRetry={inspectState.retry}
            />
          </Suspense>
        ) : (
          <>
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
                  {parsed.releaseGroup &&
                    (onFilterReleaseGroup ? (
                      <button
                        type="button"
                        onClick={() => {
                          onFilterReleaseGroup(parsed.releaseGroup!);
                          onClose();
                        }}
                        title={`Filter results by group ${parsed.releaseGroup}`}
                        className="target-min-hit inline-flex items-center justify-center min-h-6 min-w-6 rounded-md border border-border/70 bg-secondary/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground/85 hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
                      >
                        -{parsed.releaseGroup}
                      </button>
                    ) : (
                      <Badge
                        variant="outline"
                        className="text-[10px] font-mono"
                      >
                        -{parsed.releaseGroup}
                      </Badge>
                    ))}
                  {liveStatus && (
                    <Badge
                      variant={
                        liveStatus.tone === "success"
                          ? "successSoft"
                          : liveStatus.tone === "info"
                            ? "info"
                            : "secondary"
                      }
                      className="text-[10px] font-mono"
                      title={liveStatus.title}
                    >
                      {liveStatus.label}
                    </Badge>
                  )}
                  {isFreeleech && (
                    <Badge variant="success" className="text-xs">
                      Freeleech
                    </Badge>
                  )}
                  {isHalfLeech && (
                    <Badge variant="warning" className="text-xs">
                      {Math.round(
                        (activeMirror.DownloadVolumeFactor ?? 0) * 100
                      )}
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

            <TorrentExternalLinks
              imdbUrl={imdbUrl}
              normalizedImdb={normalizedImdb}
              tmdb={tmdb}
              tvdb={tvdb}
              isTv={isTv}
              commentsUrl={commentsUrl}
              genres={genres}
              tags={tags}
              onPivotMediaSearch={
                onPivotMediaSearch ? handlePivotSearch : undefined
              }
            />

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
          </>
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
        downloadRouting={downloadRouting}
        onSendToClient={onSendToClient}
        onCopyMagnet={handleCopyMagnet}
        onToggleSave={onToggleSave}
      />
    </ModalDialog>
  );
}
