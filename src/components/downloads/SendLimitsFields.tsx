import { useEffect, useId, useState } from "react";

import { ShieldAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { DownloadSendOverride } from "@/lib/downloadRouting";
import {
  bytesPerSecToMbPerSecInput,
  mbPerSecToBytesPerSec,
  parseNonNegativeFloatInput,
  parseNonNegativeIntInput,
} from "@/lib/torrentLimits";

export interface SendLimitsFieldsProps {
  override: DownloadSendOverride | undefined;
  hasTrackerHr?: boolean | undefined;
  onPatchOverride: (patch: Partial<DownloadSendOverride>) => void;
}

export function SendLimitsFields({
  override,
  hasTrackerHr = false,
  onPatchOverride,
}: SendLimitsFieldsProps) {
  const ratioId = useId();
  const seedTimeId = useId();
  const dlLimitId = useId();
  const ulLimitId = useId();

  const [ratioText, setRatioText] = useState(
    override?.ratioLimit !== undefined && override.ratioLimit !== null
      ? String(override.ratioLimit)
      : ""
  );
  const [seedTimeText, setSeedTimeText] = useState(
    override?.seedingTimeLimit !== undefined &&
      override.seedingTimeLimit !== null
      ? String(override.seedingTimeLimit)
      : ""
  );
  const [dlText, setDlText] = useState(
    bytesPerSecToMbPerSecInput(override?.downloadLimit)
  );
  const [ulText, setUlText] = useState(
    bytesPerSecToMbPerSecInput(override?.uploadLimit)
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRatioText(
      override?.ratioLimit !== undefined && override.ratioLimit !== null
        ? String(override.ratioLimit)
        : ""
    );
    setSeedTimeText(
      override?.seedingTimeLimit !== undefined &&
        override.seedingTimeLimit !== null
        ? String(override.seedingTimeLimit)
        : ""
    );
    setDlText(bytesPerSecToMbPerSecInput(override?.downloadLimit));
    setUlText(bytesPerSecToMbPerSecInput(override?.uploadLimit));
    setError(null);
  }, [
    override?.downloadLimit,
    override?.ratioLimit,
    override?.seedingTimeLimit,
    override?.uploadLimit,
  ]);

  const handleRatioChange = (raw: string) => {
    setRatioText(raw);
    const parsed = parseNonNegativeFloatInput(raw);
    if (!parsed.valid) {
      setError(`Ratio limit: ${parsed.error}`);
      return;
    }
    setError(null);
    onPatchOverride({ ratioLimit: parsed.value ?? undefined });
  };

  const handleSeedTimeChange = (raw: string) => {
    setSeedTimeText(raw);
    const parsed = parseNonNegativeIntInput(raw);
    if (!parsed.valid) {
      setError(`Seed time: ${parsed.error}`);
      return;
    }
    setError(null);
    onPatchOverride({ seedingTimeLimit: parsed.value ?? undefined });
  };

  const handleDlChange = (raw: string) => {
    setDlText(raw);
    const parsed = parseNonNegativeFloatInput(raw);
    if (!parsed.valid) {
      setError(`Download limit: ${parsed.error}`);
      return;
    }
    setError(null);
    onPatchOverride({
      downloadLimit:
        parsed.value !== null ? mbPerSecToBytesPerSec(parsed.value) : undefined,
    });
  };

  const handleUlChange = (raw: string) => {
    setUlText(raw);
    const parsed = parseNonNegativeFloatInput(raw);
    if (!parsed.valid) {
      setError(`Upload limit: ${parsed.error}`);
      return;
    }
    setError(null);
    onPatchOverride({
      uploadLimit:
        parsed.value !== null ? mbPerSecToBytesPerSec(parsed.value) : undefined,
    });
  };

  return (
    <div className="space-y-2 border-t border-border/60 pt-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-muted-foreground">
          Seeding &amp; Speed Limits
        </span>
        {hasTrackerHr && (
          <Badge
            as="span"
            variant="warningSoft"
            className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0"
          >
            <ShieldAlert className="h-2.5 w-2.5" aria-hidden="true" />
            Tracker H&amp;R
          </Badge>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label
            htmlFor={ratioId}
            className="block text-[10px] font-medium text-muted-foreground"
          >
            Ratio Limit
          </label>
          <Input
            id={ratioId}
            size="sm"
            type="number"
            min="0"
            step="0.1"
            value={ratioText}
            onChange={(e) => handleRatioChange(e.target.value)}
            placeholder="Client default"
            className="font-mono text-[11px]"
          />
        </div>
        <div className="space-y-1">
          <label
            htmlFor={seedTimeId}
            className="block text-[10px] font-medium text-muted-foreground"
          >
            Seed Time (min)
          </label>
          <Input
            id={seedTimeId}
            size="sm"
            type="number"
            min="0"
            step="1"
            value={seedTimeText}
            onChange={(e) => handleSeedTimeChange(e.target.value)}
            placeholder="Client default"
            className="font-mono text-[11px]"
          />
        </div>
        <div className="space-y-1">
          <label
            htmlFor={dlLimitId}
            className="block text-[10px] font-medium text-muted-foreground"
          >
            Download Limit (MB/s)
          </label>
          <Input
            id={dlLimitId}
            size="sm"
            type="number"
            min="0"
            step="0.5"
            value={dlText}
            onChange={(e) => handleDlChange(e.target.value)}
            placeholder="Unlimited"
            className="font-mono text-[11px]"
          />
        </div>
        <div className="space-y-1">
          <label
            htmlFor={ulLimitId}
            className="block text-[10px] font-medium text-muted-foreground"
          >
            Upload Limit (MB/s)
          </label>
          <Input
            id={ulLimitId}
            size="sm"
            type="number"
            min="0"
            step="0.5"
            value={ulText}
            onChange={(e) => handleUlChange(e.target.value)}
            placeholder="Unlimited"
            className="font-mono text-[11px]"
          />
        </div>
      </div>
      {error && (
        <p role="alert" className="text-[11px] text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
