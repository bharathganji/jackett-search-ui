import { type RefObject, memo } from "react";

import { Activity } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  useDownloadQueueSummary,
  useDownloadsActions,
  useDownloadsUi,
} from "@/contexts/DownloadsContext";
import type { DownloadClientInfo } from "@/lib/api";
import type {
  ClientRoutingRules,
  DownloadRoutingRule,
} from "@/lib/downloadRouting";

import { DownloadClientPopover } from "./DownloadClientPopover";

export interface HeaderActiveDownloadControlsProps {
  clients: DownloadClientInfo[];
  activeClient: DownloadClientInfo;
  selectedClientId: string;
  onSelectClient: (clientId: string) => void;
  category: string;
  onCategoryChange: (category: string) => void;
  paused: boolean;
  onPausedChange: (paused: boolean) => void;
  tags: string[];
  onTagsChange?: ((tags: string[]) => void) | undefined;
  savePath: string;
  onSavePathChange?: ((savePath: string) => void) | undefined;
  routingRules?: ClientRoutingRules | undefined;
  onSetRoutingRule?:
    | ((parentGroupId: number, rule: DownloadRoutingRule | null) => void)
    | undefined;
  onClearAllRoutingRules?: (() => void) | undefined;
  refreshing: boolean;
  error: string | null;
  onRefresh?: (() => Promise<boolean> | void) | undefined;
  hasRemoteClient: boolean;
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
}: {
  onOpenDownloadsQueue?: (() => void) | undefined;
  downloadsButtonRef?: RefObject<HTMLButtonElement | null> | undefined;
  downloadsActiveCount?: number | undefined;
  downloadsTotalCount?: number | undefined;
}) {
  const queueSummary = useDownloadQueueSummary();
  const downloadsUi = useDownloadsUi();
  const downloadsActions = useDownloadsActions();

  const onOpen = onOpenDownloadsQueue ?? downloadsActions?.openDownloadsDrawer;
  if (!onOpen) return null;

  const activeCount =
    downloadsActiveCount ?? queueSummary?.downloadingCount ?? 0;
  const totalCount = downloadsTotalCount ?? queueSummary?.totalCount ?? 0;
  const buttonRef = downloadsButtonRef ?? downloadsUi?.downloadsButtonRef;

  return (
    <Button
      ref={buttonRef}
      type="button"
      variant="outline"
      size="sm"
      onClick={onOpen}
      className="relative h-9 px-3 rounded-full border-control-border bg-background hover:bg-primary/5 hover:border-control-border-primary gap-1.5 shadow-sm"
    >
      <Activity
        className={`h-4 w-4 ${activeCount > 0 ? "text-primary" : "text-muted-foreground"}`}
        aria-hidden="true"
      />
      <span className="sr-only lg:not-sr-only lg:inline text-xs font-semibold">
        Queue
      </span>
      {totalCount > 0 && (
        <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold font-mono tabular-nums bg-badge-primary-soft text-badge-primary-soft-foreground border border-badge-primary-soft-border">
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

export const HeaderActiveDownloadControls = memo(
  function HeaderActiveDownloadControls(
    props: HeaderActiveDownloadControlsProps
  ) {
    return (
      <>
        <DownloadClientPopover
          clients={props.clients}
          activeClient={props.activeClient}
          selectedClientId={props.selectedClientId}
          onSelectClient={props.onSelectClient}
          category={props.category}
          onCategoryChange={props.onCategoryChange}
          paused={props.paused}
          onPausedChange={props.onPausedChange}
          tags={props.tags}
          onTagsChange={props.onTagsChange}
          savePath={props.savePath}
          onSavePathChange={props.onSavePathChange}
          routingRules={props.routingRules}
          onSetRoutingRule={props.onSetRoutingRule}
          onClearAllRoutingRules={props.onClearAllRoutingRules}
          refreshing={props.refreshing}
          error={props.error}
          onRefresh={props.onRefresh}
        />
        {props.hasRemoteClient && (
          <HeaderQueueButton
            onOpenDownloadsQueue={props.onOpenDownloadsQueue}
            downloadsButtonRef={props.downloadsButtonRef}
            downloadsActiveCount={props.downloadsActiveCount}
            downloadsTotalCount={props.downloadsTotalCount}
          />
        )}
      </>
    );
  }
);
