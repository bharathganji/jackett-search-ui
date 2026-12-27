import { memo, useCallback, useId, useMemo, useRef, useState } from "react";

import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Folder,
  HardDriveDownload,
  Info,
  Loader2,
  Magnet,
  Tag,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRestoreFocusOnClose } from "@/hooks/useFocusRestoration";
import type { SavedTorrent } from "@/hooks/useSavedTorrents";
import { type DownloadTorrentItem, buildProxiedTorrentUrl } from "@/lib/api";
import {
  type LiveStatusBadge,
  getLiveDownloadStatus,
} from "@/lib/downloadStatus";
import {
  convertSizeToGB,
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getResultKey,
} from "@/lib/searchUtils";
import { getSafeUrl } from "@/lib/utils";
import type { JackettSearchResult } from "@/types/search";

interface SavedTorrentCardProps {
  item: SavedTorrent;
  index?: number | undefined;
  removeButtonRef?: ((el: HTMLButtonElement | null) => void) | undefined;
  onRegisterRemoveButton?:
    ((savedKey: string, el: HTMLButtonElement | null) => void) | undefined;
  onRemove?: (() => void) | undefined;
  onRemoveKey?: ((savedKey: string, index: number) => void) | undefined;
  onCopySingle: (type: "magnet" | "source", content: string) => void;
  onSendToClient?: ((result: JackettSearchResult) => void) | undefined;
  onInspectDetails?:
    | ((result: JackettSearchResult, triggerEl: HTMLElement | null) => void)
    | undefined;
  onUpdateMeta?:
    | ((
        savedKey: string,
        meta: { collection?: string | undefined; tags?: string[] | undefined }
      ) => void)
    | undefined;
  activeClientName?: string | undefined;
  isSending?: boolean | undefined;
  isSent?: boolean | undefined;
  liveStatus?: LiveStatusBadge | null | undefined;
  sendingKeys?: Set<string> | undefined;
  sentKeys?: Set<string> | undefined;
  liveStatusByHash?: ReadonlyMap<string, DownloadTorrentItem> | undefined;
}

export const SavedTorrentCard = memo(function SavedTorrentCard({
  item,
  index = 0,
  removeButtonRef,
  onRegisterRemoveButton,
  onRemove,
  onRemoveKey,
  onCopySingle,
  onSendToClient,
  onInspectDetails,
  onUpdateMeta,
  activeClientName,
  isSending: isSendingProp,
  isSent: isSentProp,
  liveStatus: liveStatusProp,
  sendingKeys,
  sentKeys,
  liveStatusByHash,
}: SavedTorrentCardProps) {
  const [editingMeta, setEditingMeta] = useState(false);
  const [collectionDraft, setCollectionDraft] = useState(item.collection ?? "");
  const [tagsDraft, setTagsDraft] = useState((item.tags ?? []).join(", "));
  const editMetaBtnRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const collectionId = useId();
  const tagsId = useId();

  useRestoreFocusOnClose(editingMeta, editMetaBtnRef);

  const { magnet, downloadUrl, proxiedDownloadUrl, detailsUrl, resultKey } =
    useMemo(() => {
      const m = getPrimaryMagnetUri(item);
      const dl = getPrimaryDownloadLink(item);
      return {
        magnet: m,
        downloadUrl: dl,
        proxiedDownloadUrl: dl ? buildProxiedTorrentUrl(dl, item.Title) : null,
        detailsUrl: getSafeUrl(item.Details),
        resultKey: getResultKey(item),
      };
    }, [item]);

  const isSending = isSendingProp ?? sendingKeys?.has(resultKey) ?? false;
  const isSent = isSentProp ?? sentKeys?.has(resultKey) ?? false;
  const liveStatus =
    liveStatusProp !== undefined
      ? liveStatusProp
      : getLiveDownloadStatus(item, liveStatusByHash);

  const handleRemoveRef = useCallback(
    (el: HTMLButtonElement | null) => {
      onRegisterRemoveButton?.(item.savedKey, el);
      removeButtonRef?.(el);
    },
    [item.savedKey, onRegisterRemoveButton, removeButtonRef]
  );

  const handleRemoveClick = useCallback(() => {
    if (onRemoveKey) {
      onRemoveKey(item.savedKey, index);
    } else {
      onRemove?.();
    }
  }, [index, item.savedKey, onRemove, onRemoveKey]);

  const handleSaveMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateMeta) return;
    const parsedTags = tagsDraft
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    onUpdateMeta(item.savedKey, {
      collection: collectionDraft.trim() || undefined,
      tags: parsedTags.length > 0 ? parsedTags : undefined,
    });
    setEditingMeta(false);
  };

  return (
    <div className="rounded-xl border border-border/60 bg-secondary/20 p-3 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <p
          id={titleId}
          className="text-xs font-semibold text-foreground leading-snug line-clamp-2 break-words flex-1"
          title={item.Title}
        >
          {item.Title}
        </p>
        <Button
          ref={handleRemoveRef}
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Remove ${item.Title} from saved`}
          className="h-7 w-7 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
          onClick={handleRemoveClick}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums text-muted-foreground">
        <Badge
          as="span"
          variant="info"
          className="rounded-full px-2 py-0.5 text-[11px] font-bold"
        >
          {item.Seeders} seeds
        </Badge>
        <span className="px-2 py-0.5 rounded-full bg-secondary/60 text-foreground/80">
          {convertSizeToGB(item.Size)}
        </span>
        {liveStatus && (
          <Badge
            as="span"
            variant={
              liveStatus.tone === "success"
                ? "successSoft"
                : liveStatus.tone === "info"
                  ? "info"
                  : "secondary"
            }
            className="rounded-full px-2 py-0.5 text-[10px] font-mono"
            title={liveStatus.title}
          >
            {liveStatus.label}
          </Badge>
        )}
        <span className="ml-auto font-sans font-semibold text-muted-foreground truncate max-w-[120px]">
          {item.IndexerId}
        </span>
      </div>

      {(item.collection || (item.tags && item.tags.length > 0)) && (
        <div className="flex flex-wrap items-center gap-1">
          {item.collection && (
            <span className="inline-flex items-center gap-1 rounded-full bg-badge-primary-soft text-badge-primary-soft-foreground border border-badge-primary-soft-border px-2 py-0.5 text-[10px] font-semibold">
              <Folder className="h-2.5 w-2.5" aria-hidden="true" />
              {item.collection}
            </span>
          )}
          {item.tags?.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-0.5 rounded-full bg-secondary text-muted-foreground px-2 py-0.5 text-[10px] font-medium"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {editingMeta && onUpdateMeta && (
        <form
          onSubmit={handleSaveMeta}
          className="rounded-lg border border-border/60 bg-background p-2.5 space-y-2"
        >
          <div className="space-y-1">
            <label
              htmlFor={collectionId}
              className="text-[10px] font-semibold text-muted-foreground"
            >
              Collection
            </label>
            <Input
              id={collectionId}
              size="sm"
              placeholder="e.g. Weekend Watchlist"
              aria-describedby={titleId}
              value={collectionDraft}
              onChange={(e) => setCollectionDraft(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor={tagsId}
              className="text-[10px] font-semibold text-muted-foreground"
            >
              Tags (comma-separated)
            </label>
            <Input
              id={tagsId}
              size="sm"
              placeholder="e.g. 4k, remux"
              aria-describedby={titleId}
              value={tagsDraft}
              onChange={(e) => setTagsDraft(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setEditingMeta(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" className="h-7 px-2.5 text-xs">
              Save
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        {onSendToClient && (magnet || downloadUrl) && (
          <Button
            type="button"
            variant={isSent ? "success" : "default"}
            size="sm"
            pending={isSending}
            aria-label={`${isSent ? "Queued" : "Send"} ${item.Title} to ${activeClientName ?? "download client"}`}
            className="h-8 px-3 text-xs font-semibold rounded-full"
            onClick={() => onSendToClient(item)}
          >
            {isSending ? (
              <Loader2
                className="h-3.5 w-3.5 mr-1 animate-spin"
                aria-hidden="true"
              />
            ) : isSent ? (
              <Check className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
            ) : (
              <HardDriveDownload
                className="h-3.5 w-3.5 mr-1"
                aria-hidden="true"
              />
            )}
            {isSent ? "Queued" : "Send"}
          </Button>
        )}

        {magnet ? (
          <>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              aria-label={`Copy magnet for ${item.Title}`}
              className="h-8 px-3 text-xs font-semibold rounded-full flex-1"
              onClick={() => onCopySingle("magnet", magnet)}
            >
              <Copy className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
              Copy magnet
            </Button>
            <Button
              asChild
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-full shrink-0"
            >
              <a
                href={magnet}
                aria-label={`Open magnet link for ${item.Title}`}
                title="Open in local torrent app"
              >
                <Magnet className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </Button>
          </>
        ) : proxiedDownloadUrl ? (
          <Button
            asChild
            variant="secondary"
            size="sm"
            className="h-8 px-3 text-xs font-semibold rounded-full flex-1"
          >
            <a
              href={proxiedDownloadUrl}
              download
              aria-label={`Download .torrent for ${item.Title}`}
            >
              <Download className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
              Download .torrent
            </a>
          </Button>
        ) : null}

        {onInspectDetails && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={`Inspect details for ${item.Title}`}
            title="Inspect details"
            className="h-8 w-8 rounded-full shrink-0"
            onClick={(e) => onInspectDetails(item, e.currentTarget)}
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        )}

        {onUpdateMeta && (
          <Button
            ref={editMetaBtnRef}
            type="button"
            variant="outline"
            size="icon"
            aria-label={`Organize collection and tags for ${item.Title}`}
            aria-expanded={editingMeta}
            title="Edit collection & tags"
            className="h-8 w-8 rounded-full shrink-0"
            onClick={() => {
              setCollectionDraft(item.collection ?? "");
              setTagsDraft((item.tags ?? []).join(", "));
              setEditingMeta((prev) => !prev);
            }}
          >
            <Tag className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        )}

        {detailsUrl !== "#" && (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 px-3 text-xs font-semibold rounded-full"
          >
            <a
              href={detailsUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open source page for ${item.Title}`}
            >
              <ExternalLink className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
              Source
            </a>
          </Button>
        )}
      </div>
    </div>
  );
});
