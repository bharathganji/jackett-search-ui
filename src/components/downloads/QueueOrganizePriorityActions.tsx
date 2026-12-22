import { ArrowUpToLine, ChevronsLeftRight, ListOrdered } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { DownloadTorrentActionType } from "@/lib/api";

export type QueuePriorityAction = Extract<
  DownloadTorrentActionType,
  "top_prio" | "toggle_sequential" | "toggle_first_last_prio"
>;

interface QueueOrganizePriorityActionsProps {
  disabled: boolean;
  isSingleTorrent: boolean;
  supportsSequential: boolean;
  initialSequential: boolean | null;
  initialFirstLastPiecePrio: boolean | null;
  onPriorityAction: (action: QueuePriorityAction) => Promise<boolean> | void;
}

export function QueueOrganizePriorityActions({
  disabled,
  isSingleTorrent,
  supportsSequential,
  initialSequential,
  initialFirstLastPiecePrio,
  onPriorityAction,
}: QueueOrganizePriorityActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/50">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => void onPriorityAction("top_prio")}
        className="h-7 px-2 text-[11px]"
      >
        <ArrowUpToLine className="h-3 w-3 mr-1" aria-hidden="true" />
        Move to top
      </Button>
      {supportsSequential && (
        <>
          <Button
            type="button"
            variant={
              isSingleTorrent && initialSequential === true
                ? "secondary"
                : "outline"
            }
            size="sm"
            disabled={disabled}
            aria-pressed={
              isSingleTorrent && typeof initialSequential === "boolean"
                ? initialSequential
                : undefined
            }
            onClick={() => void onPriorityAction("toggle_sequential")}
            className="h-7 px-2 text-[11px]"
          >
            <ListOrdered className="h-3 w-3 mr-1" aria-hidden="true" />
            {isSingleTorrent && typeof initialSequential === "boolean"
              ? `Sequential: ${initialSequential ? "On" : "Off"}`
              : "Toggle sequential"}
          </Button>
          <Button
            type="button"
            variant={
              isSingleTorrent && initialFirstLastPiecePrio === true
                ? "secondary"
                : "outline"
            }
            size="sm"
            disabled={disabled}
            aria-pressed={
              isSingleTorrent && typeof initialFirstLastPiecePrio === "boolean"
                ? initialFirstLastPiecePrio
                : undefined
            }
            onClick={() => void onPriorityAction("toggle_first_last_prio")}
            className="h-7 px-2 text-[11px]"
          >
            <ChevronsLeftRight className="h-3 w-3 mr-1" aria-hidden="true" />
            {isSingleTorrent && typeof initialFirstLastPiecePrio === "boolean"
              ? `First/Last pieces: ${initialFirstLastPiecePrio ? "On" : "Off"}`
              : "Toggle first/last pieces"}
          </Button>
        </>
      )}
    </div>
  );
}
