import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { Info, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { LoadingFallback } from "@/components/ui/loading-fallback";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Tabs, TabsPanel } from "@/components/ui/tabs";
import { useSafeTimers } from "@/hooks/useSafeTimers";
import { useTorrentInspect } from "@/hooks/useTorrentInspect";
import { type DownloadTorrentItem, buildProxiedTorrentUrl } from "@/lib/api";
import type {
  DownloadRoutingContext,
  DownloadSendOverride,
} from "@/lib/downloadRouting";
import {
  type LiveStatusBadge,
  resolveLiveDownloadStatus,
} from "@/lib/downloadStatus";
import type { QualityProfile } from "@/lib/qualityProfiles";
import {
  getParsedRelease,
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getResultKey,
  getResultMirrors,
} from "@/lib/searchUtils";
import { normalizeImdbId } from "@/lib/structuredSearch";
import { getSafeUrl } from "@/lib/utils";
import type {
  JackettSearchResult,
  StructuredSearchParams,
} from "@/types/search";

import { BestMatchBreakdownCard } from "./details/BestMatchBreakdownCard";
import { DetailsFooterActions } from "./details/DetailsFooterActions";
import { InfoHashCard } from "./details/InfoHashCard";
import { TorrentDetailsOverviewHero } from "./details/TorrentDetailsOverviewHero";
import { TorrentDetailsTabBar } from "./details/TorrentDetailsTabBar";
import { TorrentExternalLinks } from "./details/TorrentExternalLinks";
import { TorrentStatsGrid } from "./details/TorrentStatsGrid";
import { TrackerMirrorsList } from "./details/TrackerMirrorsList";

const loadTorrentFilesTab = () =>
  import("./details/TorrentFilesTab").then((m) => ({
    default: m.TorrentFilesTab,
  }));

const TorrentFilesTab = lazy(loadTorrentFilesTab);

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
  liveBadgeByHash?: ReadonlyMap<string, LiveStatusBadge> | undefined;
  onPivotMediaSearch?: ((params: StructuredSearchParams) => void) | undefined;
  onFilterReleaseGroup?: ((group: string) => void) | undefined;
  onFilterGenre?: ((genre: string) => void) | undefined;
  onFilterTag?: ((tag: string) => void) | undefined;
  activeQualityProfile?: QualityProfile | undefined;
  restoreFocusTo?: HTMLElement | null;
}

export function TorrentDetailsDrawer({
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
  liveBadgeByHash,
  onPivotMediaSearch,
  onFilterReleaseGroup,
  onFilterGenre,
  onFilterTag,
  activeQualityProfile,
  restoreFocusTo,
}: TorrentDetailsDrawerProps) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const { schedule, clearAll } = useSafeTimers();
  const [copiedHash, setCopiedHash] = useState(false);
  const [copiedMagnet, setCopiedMagnet] = useState(false);
  const [selectedMirrorIndex, setSelectedMirrorIndex] = useState(0);
  const [posterFailed, setPosterFailed] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "files">("overview");
  const [unwantedFileIndices, setUnwantedFileIndices] = useState<Set<number>>(
    () => new Set()
  );

  useEffect(() => {
    clearAll();
    setCopiedHash(false);
    setCopiedMagnet(false);
    setSelectedMirrorIndex(0);
    setPosterFailed(false);
    setActiveTab("overview");
    setUnwantedFileIndices(new Set());
    if (result) {
      schedule(
        "prefetchFilesTab",
        () => {
          void loadTorrentFilesTab();
        },
        0
      );
    }
  }, [clearAll, result, schedule]);

  const handlePrefetchFiles = useCallback(() => {
    void loadTorrentFilesTab();
  }, []);

  useEffect(() => {
    setUnwantedFileIndices(new Set());
  }, [selectedMirrorIndex]);

  const mirrors = result ? getResultMirrors(result) : [];
  const activeMirror = mirrors[selectedMirrorIndex] ?? result;
  const inspectState = useTorrentInspect(
    activeMirror ? getPrimaryDownloadLink(activeMirror) : null,
    Boolean(result) && activeTab === "files"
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

  if (!result || !activeMirror) return null;

  const activeResultKey = getResultKey(activeMirror);

  const magnetUri = getPrimaryMagnetUri(activeMirror);
  const downloadLink = getPrimaryDownloadLink(activeMirror);
  const proxiedDownloadLink = downloadLink
    ? buildProxiedTorrentUrl(downloadLink, activeMirror.Title)
    : null;
  const safeDetailsUrl = getSafeUrl(activeMirror.Details);
  const isFreeleech = activeMirror.DownloadVolumeFactor === 0;
  const dlFactor = activeMirror.DownloadVolumeFactor ?? 0;
  const isHalfLeech = dlFactor > 0 && dlFactor < 1;

  const parsed = getParsedRelease(activeMirror);
  const isSending = sendingKeys?.has(activeResultKey) ?? false;
  const isSent = sentKeys?.has(activeResultKey) ?? false;
  const liveStatus = resolveLiveDownloadStatus(
    activeMirror,
    liveBadgeByHash,
    liveStatusByHash
  );
  const canSend = Boolean(onSendToClient && (magnetUri || downloadLink));
  const selectedFilesSummary =
    inspectState.data &&
    inspectState.data.source === "torrent" &&
    !inspectState.data.truncated &&
    inspectState.data.files.length > 0 &&
    unwantedFileIndices.size > 0
      ? {
          totalCount: inspectState.data.files.length,
          selectedCount: Math.max(
            0,
            inspectState.data.files.length - unwantedFileIndices.size
          ),
          selectedBytes: inspectState.data.files.reduce(
            (sum, file, idx) =>
              unwantedFileIndices.has(file.index ?? idx)
                ? sum
                : sum +
                  (typeof file.size === "number" &&
                  Number.isFinite(file.size) &&
                  file.size > 0
                    ? file.size
                    : 0),
            0
          ),
          unwantedIndices: Array.from(unwantedFileIndices).sort(
            (a, b) => a - b
          ),
        }
      : undefined;
  const posterUrl = activeMirror.Poster ?? result.Poster ?? null;
  const imdb = activeMirror.Imdb ?? result.Imdb ?? null;
  const normalizedImdb = imdb !== null ? normalizeImdbId(imdb) : null;
  const imdbUrl = normalizedImdb
    ? `https://www.imdb.com/title/${encodeURIComponent(normalizedImdb)}`
    : null;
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
      panelClassName="flex flex-col w-full max-w-md h-full max-h-none bg-background border-l border-border shadow-2xl animate-in slide-in-from-right duration-200"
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

      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="flex-1 min-h-0 flex flex-col"
      >
        <TorrentDetailsTabBar
          activeTab={activeTab}
          filesCount={filesCount}
          onPrefetchFiles={handlePrefetchFiles}
        />

        {/* Body */}
        <TabsPanel
          value="files"
          className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5"
        >
          <Suspense
            fallback={
              <LoadingFallback
                message="Loading files inspector..."
                className="py-10 text-center text-xs text-muted-foreground"
              />
            }
          >
            <TorrentFilesTab
              key={downloadLink ?? activeResultKey}
              loading={inspectState.loading}
              error={inspectState.error}
              data={inspectState.data}
              hasTorrentLink={Boolean(downloadLink)}
              fallbackTitle={activeMirror.Title}
              fallbackInfoHash={activeMirror.InfoHash ?? null}
              onRetry={inspectState.retry}
              canSelectFiles={canSend}
              unwantedFileIndices={unwantedFileIndices}
              onChangeUnwantedFileIndices={setUnwantedFileIndices}
            />
          </Suspense>
        </TabsPanel>

        <TabsPanel
          value="overview"
          className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5"
        >
          <TorrentDetailsOverviewHero
            activeMirror={activeMirror}
            posterUrl={posterUrl}
            posterFailed={posterFailed}
            onPosterError={() => setPosterFailed(true)}
            trackerType={trackerType}
            parsed={parsed}
            liveStatus={liveStatus}
            isFreeleech={isFreeleech}
            isHalfLeech={isHalfLeech}
            onFilterReleaseGroup={onFilterReleaseGroup}
            onClose={onClose}
          />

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
            onFilterGenre={onFilterGenre}
            onFilterTag={onFilterTag}
            onClose={onClose}
          />

          <TrackerMirrorsList
            mirrors={mirrors}
            selectedMirrorIndex={selectedMirrorIndex}
            onSelectMirror={setSelectedMirrorIndex}
            onCopy={onCopy}
            onSendToClient={onSendToClient}
            activeClientName={activeClientName}
          />

          {activeQualityProfile && (
            <BestMatchBreakdownCard
              result={activeMirror}
              profile={activeQualityProfile}
            />
          )}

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
        </TabsPanel>
      </Tabs>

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
        selectedFilesSummary={selectedFilesSummary}
        onSendToClient={onSendToClient}
        onCopyMagnet={handleCopyMagnet}
        onToggleSave={onToggleSave}
      />
    </ModalDialog>
  );
}
