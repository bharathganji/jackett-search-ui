import type { RefObject } from "react";

import { HardDriveDownload, RefreshCw, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import type { DownloadClientInfo } from "@/lib/api";

export interface DownloadQueueHeaderProps {
  titleId: string;
  clientName: string;
  clients?: readonly DownloadClientInfo[] | undefined;
  resolvedClientId?: string | undefined;
  onSelectClient?: ((clientId: string) => void) | undefined;
  torrentCount: number;
  loading: boolean;
  onRefresh: () => void;
  onClose: () => void;
  closeBtnRef: RefObject<HTMLButtonElement | null>;
  canAdd?: boolean | undefined;
  addPanelOpen?: boolean | undefined;
  onToggleAddPanel?: (() => void) | undefined;
  addBtnRef?: RefObject<HTMLButtonElement | null> | undefined;
}

export function DownloadQueueHeader({
  titleId,
  clientName,
  clients,
  resolvedClientId,
  onSelectClient,
  torrentCount,
  loading,
  onRefresh,
  onClose,
  closeBtnRef,
  canAdd = false,
  addPanelOpen = false,
  onToggleAddPanel,
  addBtnRef,
}: DownloadQueueHeaderProps) {
  const showClientSwitcher =
    Boolean(clients && clients.length > 1) && Boolean(onSelectClient);

  return (
    <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border/60">
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <HardDriveDownload
          className="h-5 w-5 text-primary shrink-0"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h2
            id={titleId}
            className="text-base font-bold text-foreground truncate"
          >
            Downloads Queue
          </h2>
          {showClientSwitcher && clients ? (
            <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
              <Select
                size="sm"
                aria-label="Select download client"
                value={resolvedClientId ?? clients[0]?.id ?? ""}
                onChange={(e) => onSelectClient?.(e.target.value)}
                className="h-7 max-w-[200px] text-xs bg-secondary/20 border-control-border"
              >
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </Select>
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                · {torrentCount} torrent
                {torrentCount === 1 ? "" : "s"}
              </span>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground truncate">
              {clientName} · {torrentCount} torrent
              {torrentCount === 1 ? "" : "s"}
            </p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {onToggleAddPanel && (
          <Button
            ref={addBtnRef}
            type="button"
            variant={addPanelOpen ? "secondary" : "outline"}
            size="sm"
            disabled={!canAdd}
            aria-expanded={addPanelOpen}
            onClick={onToggleAddPanel}
            className="h-8 rounded-full px-2.5 text-xs font-semibold gap-1"
          >
            <span aria-hidden="true" className="text-sm leading-none">
              +
            </span>
            <span>Add</span>
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onRefresh}
          pending={loading}
          aria-label="Refresh download queue"
          className="h-8 w-8 rounded-full"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
        </Button>
        <Button
          ref={closeBtnRef}
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Close downloads queue"
          className="h-8 w-8 rounded-full"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
