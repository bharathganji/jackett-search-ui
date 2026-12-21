import { AlertTriangle, HardDrive } from "lucide-react";

import type { DiskCapacityAssessment } from "@/lib/diskCapacity";
import { convertSizeToGB } from "@/lib/searchUtils";

interface DiskCapacityBannerProps {
  assessment: DiskCapacityAssessment;
  compact?: boolean | undefined;
}

export function DiskCapacityBanner({
  assessment,
  compact = false,
}: DiskCapacityBannerProps) {
  if (assessment.level === "unknown" || assessment.freeSpaceBytes === null) {
    return null;
  }

  const requiredLabel = convertSizeToGB(assessment.requiredBytes);
  const freeLabel = convertSizeToGB(assessment.freeSpaceBytes);

  if (compact) {
    if (assessment.level === "insufficient") {
      return (
        <span
          role="status"
          className="inline-flex items-center gap-1 rounded-full border border-destructive/40 bg-destructive/10 px-2.5 py-0.5 text-[11px] font-semibold text-destructive"
        >
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>
            Needs {requiredLabel} · {freeLabel} free (short by{" "}
            {convertSizeToGB(assessment.deficitBytes)})
          </span>
        </span>
      );
    }
    if (assessment.level === "tight") {
      return (
        <span
          role="status"
          className="inline-flex items-center gap-1 rounded-full border border-badge-warning-soft-border bg-badge-warning-soft px-2.5 py-0.5 text-[11px] font-semibold text-badge-warning-soft-foreground"
        >
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>
            {requiredLabel} / {freeLabel} free · low headroom
          </span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-secondary/40 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
        <HardDrive className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>
          {requiredLabel} / {freeLabel} free
        </span>
      </span>
    );
  }

  const isInsufficient = assessment.level === "insufficient";
  const isTight = assessment.level === "tight";
  const containerClass = isInsufficient
    ? "border-destructive/40 bg-destructive/10 text-destructive"
    : isTight
      ? "border-badge-warning-soft-border bg-badge-warning-soft text-badge-warning-soft-foreground"
      : "border-border/60 bg-secondary/30 text-muted-foreground";
  const barClass = isInsufficient
    ? "bg-destructive"
    : isTight
      ? "bg-badge-warning"
      : "bg-badge-success";

  return (
    <div
      role={isInsufficient || isTight ? "status" : undefined}
      className={`rounded-xl border px-3 py-2 text-[11px] space-y-1.5 ${containerClass}`}
    >
      <div className="flex items-center justify-between gap-2 font-semibold">
        <span className="inline-flex items-center gap-1.5 min-w-0">
          {isInsufficient || isTight ? (
            <AlertTriangle
              className="h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <HardDrive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">
            {isInsufficient
              ? `Insufficient disk space (short by ${convertSizeToGB(assessment.deficitBytes)})`
              : isTight
                ? `Low disk headroom (${convertSizeToGB(Math.max(0, assessment.remainingBytes ?? 0))} left)`
                : "Disk capacity"}
          </span>
        </span>
        <span className="font-mono tabular-nums shrink-0">
          {requiredLabel} / {freeLabel} free
        </span>
      </div>
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-background/70"
        aria-hidden="true"
      >
        <div
          className={`h-full rounded-full transition-all ${barClass}`}
          style={{ width: `${assessment.usagePercent ?? 0}%` }}
        />
      </div>
    </div>
  );
}
