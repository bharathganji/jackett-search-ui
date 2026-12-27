import { memo } from "react";

import { FolderOpen } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { DownloadTorrentItem } from "@/lib/api";
import { formatEta, formatTransferSpeed } from "@/lib/downloadQueueUtils";
import { convertSizeToGB } from "@/lib/formatSize";

import { QueueCardBadges } from "./QueueCardBadges";

export interface QueueCardTelemetryProps {
  item: DownloadTorrentItem;
}

export const QueueCardTelemetry = memo(function QueueCardTelemetry({
  item,
}: QueueCardTelemetryProps) {
  const eta = formatEta(item.eta);

  return (
    <div className="min-w-0 flex-1">
      <p className="text-xs font-semibold text-foreground break-words leading-snug">
        {item.name}
      </p>
      <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px] text-muted-foreground">
        <Badge
          as="span"
          variant={
            item.state === "seeding"
              ? "successSoft"
              : item.state === "error"
                ? "warningSoft"
                : "info"
          }
          className="text-[10px] capitalize px-1.5 py-0"
        >
          {item.state}
        </Badge>
        {item.size > 0 && (
          <span className="font-mono tabular-nums">
            {convertSizeToGB(item.size)}
          </span>
        )}
        {item.download_speed > 0 && (
          <span className="font-mono tabular-nums text-primary">
            ↓ {formatTransferSpeed(item.download_speed)}
          </span>
        )}
        {item.upload_speed > 0 && (
          <span className="font-mono tabular-nums text-badge-success">
            ↑ {formatTransferSpeed(item.upload_speed)}
          </span>
        )}
        {eta && <span className="font-mono tabular-nums">ETA {eta}</span>}
        {typeof item.ratio === "number" && Number.isFinite(item.ratio) && (
          <span className="font-mono tabular-nums">
            Ratio {item.ratio.toFixed(2)}
          </span>
        )}
        {(typeof item.num_seeds === "number" ||
          typeof item.num_leechs === "number") && (
          <span
            className="font-mono tabular-nums"
            title="Connected seeds / leechers"
          >
            S:{item.num_seeds ?? 0} L:{item.num_leechs ?? 0}
          </span>
        )}
        {item.category && (
          <span className="rounded bg-secondary px-1.5 py-0 text-[10px]">
            {item.category}
          </span>
        )}
        <QueueCardBadges item={item} />
      </div>
      {item.save_path && (
        <p
          className="mt-1 flex items-center gap-1 text-[10px] font-mono text-muted-foreground/90 truncate"
          title={item.save_path}
        >
          <FolderOpen
            className="h-3 w-3 shrink-0 opacity-75"
            aria-hidden="true"
          />
          <span className="truncate">{item.save_path}</span>
        </p>
      )}
    </div>
  );
});
