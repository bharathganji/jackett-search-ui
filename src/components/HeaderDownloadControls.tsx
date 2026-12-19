import { type RefObject, Suspense, lazy, memo, useEffect, useRef } from "react";

import { Activity, AlertCircle, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  useDownloadClientsState,
  useDownloadQueueState,
  useDownloadsActions,
  useDownloadsUi,
} from "@/contexts/DownloadsContext";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import type { DownloadClientInfo } from "@/lib/api";
import type {
  ClientRoutingRules,
  DownloadRoutingRule,
} from "@/lib/downloadRouting";

const DownloadClientPopover = lazy(() =>
  import("./DownloadClientPopover").then((m) => ({
    default: m.DownloadClientPopover,
  }))
);

interface HeaderQueueButtonProps {
  onOpenDownloadsQueue?: (() => void) | undefined;
  downloadsButtonRef?: RefObject<HTMLButtonElement | null> | undefined;
  downloadsActiveCount?: number | undefined;
  downloadsTotalCount?: number | undefined;
}

const HeaderQueueButton = memo(function HeaderQueueButton({
  onOpenDownloadsQueue,
  downloadsButtonRef,
  downloadsActiveCount,
  downloadsTotalCount,
}: HeaderQueueButtonProps) {
  const queueState = useDownloadQueueState();
  const downloadsUi = useDownloadsUi();
  const downloadsActions = useDownloadsActions();

  const onOpen = onOpenDownloadsQueue ?? downloadsActions?.openDownloadsDrawer;
  if (!onOpen) return null;

  const activeCount = downloadsActiveCount ?? queueState?.downloadingCount ?? 0;
  const totalCount = downloadsTotalCount ?? queueState?.torrents.length ?? 0;
  const buttonRef = downloadsButtonRef ?? downloadsUi?.downloadsButtonRef;

  return (
    <Button
      ref={buttonRef}
      type="button"
      variant="outline"
      size="sm"
      onClick={onOpen}
      className="relative h-9 px-3 rounded-full border-border/80 bg-background hover:bg-primary/5 hover:border-primary/50 gap-1.5 shadow-sm"
    >
      <Activity
        className={`h-4 w-4 ${activeCount > 0 ? "text-primary" : "text-muted-foreground"}`}
        aria-hidden="true"
      />
      <span className="sr-only lg:not-sr-only lg:inline text-xs font-semibold">
        Queue
      </span>
      {totalCount > 0 && (
        <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold font-mono tabular-nums bg-primary/10 text-primary">
          {activeCount > 0 ? activeCount : totalCount}
        </span>
      )}
      <span className="sr-only">
        {totalCount > 0
          ? ` downloads, ${activeCount} active, ${totalCount} total`
          : " downloads"}
      </span>
    </Button>
  );
});

export interface HeaderDownloadControlsProps {
  downloadsButtonRef?: RefObject<HTMLButtonElement | null> | undefined;
  downloadClients?: DownloadClientInfo[] | undefined;
  activeDownloadClient?: DownloadClientInfo | null | undefined;
  selectedDownloadClientId?: string | undefined;
  onSelectDownloadClient?: ((clientId: string) => void) | undefined;
  downloadCategory?: string | undefined;
  onDownloadCategoryChange?: ((category: string) => void) | undefined;
  downloadPaused?: boolean | undefined;
  onDownloadPausedChange?: ((paused: boolean) => void) | undefined;
  downloadTags?: string[] | undefined;
  onDownloadTagsChange?: ((tags: string[]) => void) | undefined;
  downloadSavePath?: string | undefined;
  onDownloadSavePathChange?: ((savePath: string) => void) | undefined;
  downloadRoutingRules?: ClientRoutingRules | undefined;
  onSetDownloadRoutingRule?:
    | ((parentGroupId: number, rule: DownloadRoutingRule | null) => void)
    | undefined;
  onClearAllDownloadRoutingRules?: (() => void) | undefined;
  downloadClientsRefreshing?: boolean | undefined;
  downloadClientsError?: string | null | undefined;
  onRefreshDownloadClients?: (() => Promise<boolean> | void) | undefined;
  onOpenDownloadsQueue?: (() => void) | undefined;
  downloadsActiveCount?: number | undefined;
  downloadsTotalCount?: number | undefined;
}

export const HeaderDownloadControls = memo(function HeaderDownloadControls(
  props: HeaderDownloadControlsProps
) {
  const { announceAssertive } = useAnnouncer();
  const lastAnnouncedClientErrorRef = useRef<string | null>(null);
  const clientsSlice = useDownloadClientsState();
  const ctxClients = clientsSlice?.downloadClientsState;

  const downloadClients = props.downloadClients ?? ctxClients?.clients ?? [];
  const activeDownloadClient =
    props.activeDownloadClient !== undefined
      ? props.activeDownloadClient
      : (ctxClients?.activeClient ?? null);
  const selectedDownloadClientId =
    props.selectedDownloadClientId ?? ctxClients?.selectedClientId ?? "";
  const onSelectDownloadClient =
    props.onSelectDownloadClient ?? ctxClients?.setSelectedClientId;
  const downloadCategory = props.downloadCategory ?? ctxClients?.category ?? "";
  const onDownloadCategoryChange =
    props.onDownloadCategoryChange ?? ctxClients?.setCategory;
  const downloadPaused = props.downloadPaused ?? ctxClients?.paused ?? false;
  const onDownloadPausedChange =
    props.onDownloadPausedChange ?? ctxClients?.setPaused;
  const downloadTags = props.downloadTags ?? ctxClients?.tags ?? [];
  const onDownloadTagsChange =
    props.onDownloadTagsChange ?? ctxClients?.setTags;
  const downloadSavePath = props.downloadSavePath ?? ctxClients?.savePath ?? "";
  const onDownloadSavePathChange =
    props.onDownloadSavePathChange ?? ctxClients?.setSavePath;
  const downloadRoutingRules =
    props.downloadRoutingRules ?? ctxClients?.activeRoutingRules;
  const onSetDownloadRoutingRule =
    props.onSetDownloadRoutingRule ?? ctxClients?.setRoutingRule;
  const onClearAllDownloadRoutingRules =
    props.onClearAllDownloadRoutingRules ?? ctxClients?.clearAllRoutingRules;
  const downloadClientsRefreshing =
    props.downloadClientsRefreshing ?? ctxClients?.refreshing ?? false;
  const downloadClientsError =
    props.downloadClientsError !== undefined
      ? props.downloadClientsError
      : (ctxClients?.error ?? null);
  const onRefreshDownloadClients =
    props.onRefreshDownloadClients ?? ctxClients?.refreshClients;
  const hasRemoteClient =
    props.onOpenDownloadsQueue !== undefined ||
    Boolean(ctxClients?.hasRemoteClient);

  useEffect(() => {
    if (
      !activeDownloadClient &&
      downloadClientsError &&
      downloadClientsError !== lastAnnouncedClientErrorRef.current
    ) {
      lastAnnouncedClientErrorRef.current = downloadClientsError;
      announceAssertive(
        `Unable to load download clients: ${downloadClientsError}`
      );
    } else if (!downloadClientsError) {
      lastAnnouncedClientErrorRef.current = null;
    }
  }, [activeDownloadClient, announceAssertive, downloadClientsError]);

  return (
    <>
      {!activeDownloadClient &&
        downloadClientsError &&
        onRefreshDownloadClients && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={downloadClientsRefreshing}
            onClick={() => void onRefreshDownloadClients()}
            title={downloadClientsError}
            className="relative h-9 px-3 rounded-full border-destructive/50 bg-destructive/5 text-destructive hover:bg-destructive/10 gap-1.5 shadow-sm"
          >
            {downloadClientsRefreshing ? (
              <RefreshCw
                className="h-3.5 w-3.5 animate-spin shrink-0"
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
            )}
            <span className="text-xs font-semibold">Retry clients</span>
          </Button>
        )}
      {activeDownloadClient &&
        onSelectDownloadClient &&
        onDownloadCategoryChange &&
        onDownloadPausedChange && (
          <>
            <Suspense fallback={null}>
              <DownloadClientPopover
                clients={downloadClients}
                activeClient={activeDownloadClient}
                selectedClientId={selectedDownloadClientId}
                onSelectClient={onSelectDownloadClient}
                category={downloadCategory}
                onCategoryChange={onDownloadCategoryChange}
                paused={downloadPaused}
                onPausedChange={onDownloadPausedChange}
                tags={downloadTags}
                onTagsChange={onDownloadTagsChange}
                savePath={downloadSavePath}
                onSavePathChange={onDownloadSavePathChange}
                routingRules={downloadRoutingRules}
                onSetRoutingRule={onSetDownloadRoutingRule}
                onClearAllRoutingRules={onClearAllDownloadRoutingRules}
                refreshing={downloadClientsRefreshing}
                error={downloadClientsError}
                onRefresh={onRefreshDownloadClients}
              />
            </Suspense>
            {hasRemoteClient && (
              <HeaderQueueButton
                onOpenDownloadsQueue={props.onOpenDownloadsQueue}
                downloadsButtonRef={props.downloadsButtonRef}
                downloadsActiveCount={props.downloadsActiveCount}
                downloadsTotalCount={props.downloadsTotalCount}
              />
            )}
          </>
        )}
    </>
  );
});
