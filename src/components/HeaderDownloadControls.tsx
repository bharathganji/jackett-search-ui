import { type RefObject, Suspense, lazy, memo, useEffect, useRef } from "react";

import { AlertCircle, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useDownloadClientsState } from "@/contexts/DownloadsContext";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import type { DownloadClientInfo } from "@/lib/api";
import type {
  ClientRoutingRules,
  DownloadRoutingRule,
} from "@/lib/downloadRouting";

const HeaderActiveDownloadControls = lazy(() =>
  import("./HeaderActiveDownloadControls").then((m) => ({
    default: m.HeaderActiveDownloadControls,
  }))
);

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
            className="relative h-9 px-3 rounded-full border-control-border-destructive bg-destructive/5 text-destructive hover:bg-destructive/10 gap-1.5 shadow-sm"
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
          <Suspense fallback={null}>
            <HeaderActiveDownloadControls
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
              hasRemoteClient={hasRemoteClient}
              onOpenDownloadsQueue={props.onOpenDownloadsQueue}
              downloadsButtonRef={props.downloadsButtonRef}
              downloadsActiveCount={props.downloadsActiveCount}
              downloadsTotalCount={props.downloadsTotalCount}
            />
          </Suspense>
        )}
    </>
  );
});
