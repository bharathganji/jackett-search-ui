import { Gauge, HardDrive, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  type DownloadQueueTelemetry,
  formatTransferSpeed,
} from "@/lib/downloadQueueUtils";
import { convertSizeToGB } from "@/lib/searchUtils";

interface DownloadQueueTelemetryBarProps {
  telemetry: DownloadQueueTelemetry;
  altSpeedPending: boolean;
  onToggleAltSpeed?: (() => void) | undefined;
}

export function DownloadQueueTelemetryBar({
  telemetry,
  altSpeedPending,
  onToggleAltSpeed,
}: DownloadQueueTelemetryBarProps) {
  const hasAnyMetric =
    telemetry.downloadSpeed !== null ||
    telemetry.uploadSpeed !== null ||
    telemetry.freeSpaceBytes !== null ||
    telemetry.altSpeedEnabled !== null;

  if (!hasAnyMetric && !onToggleAltSpeed) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2 border-b border-border/50 bg-muted/25 text-[11px]">
      <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-muted-foreground">
        {telemetry.downloadSpeed !== null && (
          <span className="text-primary font-semibold">
            ↓ {formatTransferSpeed(telemetry.downloadSpeed)}
          </span>
        )}
        {telemetry.uploadSpeed !== null && (
          <span className="text-badge-success font-semibold">
            ↑ {formatTransferSpeed(telemetry.uploadSpeed)}
          </span>
        )}
        {telemetry.freeSpaceBytes !== null && telemetry.freeSpaceBytes >= 0 && (
          <span
            className="inline-flex items-center gap-1"
            title="Free disk space on download client"
          >
            <HardDrive className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{convertSizeToGB(telemetry.freeSpaceBytes)} free</span>
          </span>
        )}
      </div>

      {onToggleAltSpeed && (
        <Button
          type="button"
          variant={telemetry.altSpeedEnabled ? "default" : "outline"}
          size="sm"
          disabled={altSpeedPending}
          aria-pressed={Boolean(telemetry.altSpeedEnabled)}
          onClick={onToggleAltSpeed}
          className="h-7 px-2.5 text-[11px] rounded-full gap-1.5"
        >
          {altSpeedPending ? (
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
          ) : (
            <Gauge className="h-3 w-3" aria-hidden="true" />
          )}
          <span>
            {telemetry.altSpeedEnabled ? "Alt Speed: On" : "Alt Speed: Off"}
          </span>
        </Button>
      )}
    </div>
  );
}
