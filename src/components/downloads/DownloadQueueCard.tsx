import {
  createContext,
  memo,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import { AlertTriangle } from "lucide-react";

import { ErrorBanner } from "@/components/ui/error-banner";
import { SelectionCheckbox } from "@/components/ui/selection-checkbox";
import { useRestoreFocusOnClose } from "@/hooks/useFocusRestoration";
import type {
  DownloadClientInfo,
  DownloadTorrentActionType,
  DownloadTorrentItem,
  DownloadTorrentMetadataRequest,
} from "@/lib/api";

import { QueueCardActionBar } from "./QueueCardActionBar";
import { QueueCardDisclosurePanels } from "./QueueCardDisclosurePanels";
import { QueueCardTelemetry } from "./QueueCardTelemetry";

export interface DownloadQueueCardClientContext {
  clientName: string;
  client?: DownloadClientInfo | undefined;
}

export interface DownloadQueueCardInteraction {
  isPending: boolean;
  isConfirmingRemove: boolean;
  isSelected?: boolean | undefined;
}

export interface DownloadQueueCardActions {
  onToggleSelect?: ((infoHash: string) => void) | undefined;
  onTogglePauseResume: (infoHash: string, isPaused: boolean) => void;
  onRecheck?: ((infoHash: string) => void) | undefined;
  onReannounce?: ((infoHash: string) => Promise<boolean> | void) | undefined;
  onPriorityAction?:
    | ((
        infoHash: string,
        action: Extract<
          DownloadTorrentActionType,
          "top_prio" | "toggle_sequential" | "toggle_first_last_prio"
        >
      ) => Promise<boolean> | void)
    | undefined;
  onUpdateMetadata?:
    | ((
        payload: Omit<DownloadTorrentMetadataRequest, "client_id">
      ) => Promise<boolean>)
    | undefined;
  onRefreshQueue?: (() => void) | undefined;
  onToggleConfirmRemove: (hashKey: string, isConfirming: boolean) => void;
  onConfirmRemove: (
    infoHash: string,
    hashKey: string,
    deleteFiles: boolean,
    index: number
  ) => void;
  onCancelRemove: (hashKey: string) => void;
  onRegisterRemoveButton: (
    hashKey: string,
    el: HTMLButtonElement | null
  ) => void;
}

export interface DownloadQueueCardProps {
  item: DownloadTorrentItem;
  index: number;
  clientContext: DownloadQueueCardClientContext;
  interaction: DownloadQueueCardInteraction;
  actions: DownloadQueueCardActions;
}

export const DownloadQueueCard = memo(function DownloadQueueCard({
  item,
  index,
  clientContext,
  interaction,
  actions,
}: DownloadQueueCardProps) {
  const { clientName, client } = clientContext;
  const { isPending, isConfirmingRemove, isSelected = false } = interaction;
  const {
    onToggleSelect,
    onTogglePauseResume,
    onRecheck,
    onReannounce,
    onPriorityAction,
    onUpdateMetadata,
    onRefreshQueue,
    onToggleConfirmRemove,
    onConfirmRemove,
    onCancelRemove,
    onRegisterRemoveButton,
  } = actions;

  const confirmId = useId();
  const filesPanelId = useId();
  const diagnosticsPanelId = useId();
  const organizePanelId = useId();
  const [showFiles, setShowFiles] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [showOrganize, setShowOrganize] = useState(false);
  const organizeBtnRef = useRef<HTMLButtonElement>(null);
  useRestoreFocusOnClose(showOrganize, organizeBtnRef);

  const hashKey = item.info_hash.toLowerCase();
  const pct = Math.min(100, Math.max(0, Math.round(item.progress * 100)));
  const isPaused = item.state === "paused";

  const handleToggleFiles = useCallback(() => {
    setShowFiles((v) => !v);
    setShowDiagnostics(false);
    setShowOrganize(false);
  }, []);

  const handleToggleDiagnostics = useCallback(() => {
    setShowDiagnostics((v) => !v);
    setShowFiles(false);
    setShowOrganize(false);
  }, []);

  const handleToggleOrganize = useCallback(() => {
    setShowOrganize((v) => !v);
    setShowFiles(false);
    setShowDiagnostics(false);
  }, []);

  const handleCloseOrganize = useCallback(() => {
    setShowOrganize(false);
  }, []);

  return (
    <div className="pb-3">
      <div
        className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
          isSelected
            ? "border-primary/60 bg-primary/5"
            : "border-border/70 bg-card/80"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            {onToggleSelect && (
              <SelectionCheckbox
                checked={isSelected}
                onChange={() => onToggleSelect(item.info_hash)}
                ariaLabel={`Select ${item.name}`}
                className="-ml-1 -mt-0.5 shrink-0"
              />
            )}
            <QueueCardTelemetry item={item} />
          </div>

          <QueueCardActionBar
            item={item}
            hashKey={hashKey}
            isPaused={isPaused}
            isPending={isPending}
            isConfirmingRemove={isConfirmingRemove}
            showFiles={showFiles}
            showDiagnostics={showDiagnostics}
            showOrganize={showOrganize}
            hasOrganize={Boolean(onUpdateMetadata)}
            confirmId={confirmId}
            filesPanelId={filesPanelId}
            diagnosticsPanelId={diagnosticsPanelId}
            organizePanelId={organizePanelId}
            organizeBtnRef={organizeBtnRef}
            onTogglePauseResume={onTogglePauseResume}
            onRecheck={onRecheck}
            onReannounce={onReannounce}
            onToggleFiles={handleToggleFiles}
            onToggleDiagnostics={handleToggleDiagnostics}
            onToggleOrganize={handleToggleOrganize}
            onToggleConfirmRemove={onToggleConfirmRemove}
            onRegisterRemoveButton={onRegisterRemoveButton}
          />
        </div>

        {item.error_message && (
          <ErrorBanner
            announceMode="visual-only"
            icon={
              <AlertTriangle
                className="h-3.5 w-3.5 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            }
            className="border-destructive/30 py-1.5"
          >
            <span className="sr-only">Error: </span>
            {item.error_message}
          </ErrorBanner>
        )}

        <div className="space-y-1">
          <div
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${item.name} progress`}
            className="h-1.5 w-full rounded-full bg-secondary overflow-hidden"
          >
            <div
              className={`h-full rounded-full transition-all ${
                item.state === "seeding"
                  ? "bg-badge-success"
                  : item.state === "paused"
                    ? "bg-progress-paused"
                    : "bg-primary"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] text-muted-foreground font-mono tabular-nums">
            <span>{pct}%</span>
            {item.tags.length > 0 && (
              <span className="truncate max-w-[65%]">
                {item.tags.join(", ")}
              </span>
            )}
          </div>
        </div>

        <QueueCardDisclosurePanels
          item={item}
          index={index}
          hashKey={hashKey}
          clientName={clientName}
          client={client}
          isPending={isPending}
          isConfirmingRemove={isConfirmingRemove}
          showFiles={showFiles}
          showDiagnostics={showDiagnostics}
          showOrganize={showOrganize}
          confirmId={confirmId}
          filesPanelId={filesPanelId}
          diagnosticsPanelId={diagnosticsPanelId}
          organizePanelId={organizePanelId}
          onRefreshQueue={onRefreshQueue}
          onReannounce={onReannounce}
          onPriorityAction={onPriorityAction}
          onUpdateMetadata={onUpdateMetadata}
          onCloseOrganize={handleCloseOrganize}
          onConfirmRemove={onConfirmRemove}
          onCancelRemove={onCancelRemove}
        />
      </div>
    </div>
  );
});

export interface QueueCardInteractionState {
  actionPendingHashes: ReadonlySet<string>;
  confirmRemoveHash: string | null;
  selectedHashes: ReadonlySet<string>;
}

const EMPTY_HASH_SET: ReadonlySet<string> = new Set();

const QueueCardInteractionContext = createContext<QueueCardInteractionState>({
  actionPendingHashes: EMPTY_HASH_SET,
  confirmRemoveHash: null,
  selectedHashes: EMPTY_HASH_SET,
});

export function QueueCardInteractionProvider({
  value,
  children,
}: {
  value: QueueCardInteractionState;
  children: React.ReactNode;
}) {
  return (
    <QueueCardInteractionContext.Provider value={value}>
      {children}
    </QueueCardInteractionContext.Provider>
  );
}

export const QueueCardAdapter = memo(function QueueCardAdapter({
  item,
  index,
  clientContext,
  actions,
}: Omit<DownloadQueueCardProps, "interaction">) {
  const { actionPendingHashes, confirmRemoveHash, selectedHashes } = useContext(
    QueueCardInteractionContext
  );
  const hashKey = item.info_hash.toLowerCase();
  const isPending = actionPendingHashes.has(hashKey);
  const isConfirmingRemove = confirmRemoveHash === hashKey;
  const isSelected = selectedHashes.has(hashKey);
  const interaction = useMemo(
    () => ({ isPending, isConfirmingRemove, isSelected }),
    [isConfirmingRemove, isPending, isSelected]
  );
  return (
    <DownloadQueueCard
      item={item}
      index={index}
      clientContext={clientContext}
      interaction={interaction}
      actions={actions}
    />
  );
});
