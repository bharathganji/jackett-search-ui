import { useEffect, useState } from "react";

import { ShieldAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { DownloadSendOverride } from "@/lib/downloadRouting";
import {
  type TorrentLimitFieldErrors,
  type TorrentLimitFieldKey,
  bytesPerSecToMbPerSecInput,
  mbPerSecToBytesPerSec,
  parseNonNegativeFloatInput,
  parseNonNegativeIntInput,
} from "@/lib/torrentLimits";

import { TorrentLimitFieldGroup } from "./TorrentLimitFieldGroup";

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
  const [fieldErrors, setFieldErrors] = useState<TorrentLimitFieldErrors>({});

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
    setFieldErrors({});
  }, [
    override?.downloadLimit,
    override?.ratioLimit,
    override?.seedingTimeLimit,
    override?.uploadLimit,
  ]);

  const setFieldError = (
    key: TorrentLimitFieldKey,
    message: string | undefined
  ) => {
    setFieldErrors((prev) => {
      if (message === undefined) {
        if (!(key in prev)) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return { ...prev, [key]: message };
    });
  };

  const handleRatioChange = (raw: string) => {
    setRatioText(raw);
    const parsed = parseNonNegativeFloatInput(raw);
    if (!parsed.valid) {
      setFieldError("ratio", parsed.error);
      return;
    }
    setFieldError("ratio", undefined);
    onPatchOverride({ ratioLimit: parsed.value ?? undefined });
  };

  const handleSeedTimeChange = (raw: string) => {
    setSeedTimeText(raw);
    const parsed = parseNonNegativeIntInput(raw);
    if (!parsed.valid) {
      setFieldError("seedTime", parsed.error);
      return;
    }
    setFieldError("seedTime", undefined);
    onPatchOverride({ seedingTimeLimit: parsed.value ?? undefined });
  };

  const handleDlChange = (raw: string) => {
    setDlText(raw);
    const parsed = parseNonNegativeFloatInput(raw);
    if (!parsed.valid) {
      setFieldError("downloadLimit", parsed.error);
      return;
    }
    setFieldError("downloadLimit", undefined);
    onPatchOverride({
      downloadLimit:
        parsed.value !== null ? mbPerSecToBytesPerSec(parsed.value) : undefined,
    });
  };

  const handleUlChange = (raw: string) => {
    setUlText(raw);
    const parsed = parseNonNegativeFloatInput(raw);
    if (!parsed.valid) {
      setFieldError("uploadLimit", parsed.error);
      return;
    }
    setFieldError("uploadLimit", undefined);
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
      <TorrentLimitFieldGroup
        ratioLimit={ratioText}
        seedTimeLimit={seedTimeText}
        downloadLimit={dlText}
        uploadLimit={ulText}
        errors={fieldErrors}
        inputSize="sm"
        inputClassName="font-mono text-[11px]"
        onRatioChange={handleRatioChange}
        onSeedTimeChange={handleSeedTimeChange}
        onDownloadLimitChange={handleDlChange}
        onUploadLimitChange={handleUlChange}
      />
    </div>
  );
}
