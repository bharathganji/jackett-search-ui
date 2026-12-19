import {
  Check,
  Copy,
  Download,
  ExternalLink,
  HardDriveDownload,
  Loader2,
  Magnet,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type DownloadTorrentItem, buildProxiedTorrentUrl } from "@/lib/api";
import {
  type LiveStatusBadge,
  resolveLiveDownloadStatus,
} from "@/lib/downloadStatus";
import {
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getResultKey,
} from "@/lib/searchUtils";
import { getSafeUrl } from "@/lib/utils";
import type { JackettSearchResult } from "@/types/search";

interface CompareActionsRowProps {
  items: JackettSearchResult[];
  onCopy: (type: "magnet" | "source", content: string) => void;
  onSendToClient?: ((result: JackettSearchResult) => void) | undefined;
  activeClientName?: string | undefined;
  sendingKeys?: Set<string> | undefined;
  sentKeys?: Set<string> | undefined;
  liveStatusByHash?: ReadonlyMap<string, DownloadTorrentItem> | undefined;
  liveBadgeByHash?: ReadonlyMap<string, LiveStatusBadge> | undefined;
}

export function CompareActionsRow({
  items,
  onCopy,
  onSendToClient,
  activeClientName,
  sendingKeys,
  sentKeys,
  liveStatusByHash,
  liveBadgeByHash,
}: CompareActionsRowProps) {
  return (
    <tr>
      <th
        scope="row"
        className="py-3 pr-3 text-left font-semibold text-muted-foreground align-top"
      >
        Actions
      </th>
      {items.map((item, idx) => {
        const magnet = getPrimaryMagnetUri(item);
        const downloadUrl = getPrimaryDownloadLink(item);
        const proxiedUrl = downloadUrl
          ? buildProxiedTorrentUrl(downloadUrl, item.Title)
          : null;
        const safeDetails = getSafeUrl(item.Details);
        const sendLabel = activeClientName
          ? `Send to ${activeClientName}`
          : "Send to client";
        const itemKey = getResultKey(item);
        const isSending = sendingKeys?.has(itemKey) ?? false;
        const isSent = sentKeys?.has(itemKey) ?? false;
        const liveStatus = resolveLiveDownloadStatus(
          item,
          liveBadgeByHash,
          liveStatusByHash
        );

        return (
          <td key={`actions-${idx}`} className="py-3 px-3 align-top">
            <div className="flex flex-col gap-1.5">
              {liveStatus && (
                <Badge
                  variant={
                    liveStatus.tone === "success"
                      ? "successSoft"
                      : liveStatus.tone === "info"
                        ? "info"
                        : "secondary"
                  }
                  className="w-fit text-[10px] font-mono"
                  title={liveStatus.title}
                >
                  {liveStatus.label}
                </Badge>
              )}
              {onSendToClient && (magnet || downloadUrl) && (
                <Button
                  type="button"
                  variant={isSent ? "success" : "default"}
                  size="sm"
                  disabled={isSending}
                  aria-label={`${isSent ? "Queued" : sendLabel}: ${item.Title}`}
                  className="h-8 px-3 rounded-full text-xs font-semibold justify-start"
                  onClick={() => onSendToClient(item)}
                >
                  {isSending ? (
                    <Loader2
                      className="h-3.5 w-3.5 mr-1.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : isSent ? (
                    <Check className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
                  ) : (
                    <HardDriveDownload
                      className="h-3.5 w-3.5 mr-1.5"
                      aria-hidden="true"
                    />
                  )}
                  {isSent ? "Queued" : sendLabel}
                </Button>
              )}
              {magnet && (
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    variant={onSendToClient ? "outline" : "default"}
                    size="sm"
                    aria-label={`Copy magnet for ${item.Title}`}
                    className="h-8 px-2.5 rounded-full text-xs font-semibold flex-1"
                    onClick={() => onCopy("magnet", magnet)}
                  >
                    <Copy className="h-3 w-3 mr-1" aria-hidden="true" />
                    Copy
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5 rounded-full text-xs font-semibold"
                  >
                    <a
                      href={magnet}
                      aria-label={`Open magnet link for ${item.Title}`}
                    >
                      <Magnet className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </Button>
                </div>
              )}
              {proxiedUrl && (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-8 px-3 rounded-full text-xs font-semibold justify-start"
                >
                  <a
                    href={proxiedUrl}
                    download
                    aria-label={`Download .torrent for ${item.Title}`}
                  >
                    <Download
                      className="h-3.5 w-3.5 mr-1.5"
                      aria-hidden="true"
                    />
                    .torrent
                  </a>
                </Button>
              )}
              {safeDetails !== "#" && (
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="h-8 px-3 rounded-full text-xs font-semibold justify-start"
                >
                  <a
                    href={safeDetails}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Source page for ${item.Title}`}
                  >
                    <ExternalLink
                      className="h-3.5 w-3.5 mr-1.5"
                      aria-hidden="true"
                    />
                    Source
                  </a>
                </Button>
              )}
            </div>
          </td>
        );
      })}
    </tr>
  );
}
