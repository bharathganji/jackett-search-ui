import type { TorrentLimitFieldErrors } from "@/lib/torrentLimits";

import { TorrentLimitFieldGroup } from "./TorrentLimitFieldGroup";

export interface QueueOrganizeLimitsGridProps {
  id: string;
  ratioLimit: string;
  seedTimeLimit: string;
  downloadLimit: string;
  uploadLimit: string;
  disabled: boolean;
  errors?: TorrentLimitFieldErrors | undefined;
  error?: string | null | undefined;
  onRatioChange: (value: string) => void;
  onSeedTimeChange: (value: string) => void;
  onDownloadLimitChange: (value: string) => void;
  onUploadLimitChange: (value: string) => void;
}

export function QueueOrganizeLimitsGrid({
  id,
  ratioLimit,
  seedTimeLimit,
  downloadLimit,
  uploadLimit,
  disabled,
  errors,
  error,
  onRatioChange,
  onSeedTimeChange,
  onDownloadLimitChange,
  onUploadLimitChange,
}: QueueOrganizeLimitsGridProps) {
  const hasFieldErrors = Boolean(errors && Object.values(errors).some(Boolean));

  return (
    <div className="space-y-1.5 border-t border-border/50 pt-2">
      <p className="text-[11px] font-medium text-muted-foreground">
        Seeding &amp; Speed Limits
      </p>
      <TorrentLimitFieldGroup
        idPrefix={id}
        ratioLimit={ratioLimit}
        seedTimeLimit={seedTimeLimit}
        downloadLimit={downloadLimit}
        uploadLimit={uploadLimit}
        disabled={disabled}
        errors={errors}
        inputSize="default"
        inputClassName="h-8 text-xs font-mono"
        onRatioChange={onRatioChange}
        onSeedTimeChange={onSeedTimeChange}
        onDownloadLimitChange={onDownloadLimitChange}
        onUploadLimitChange={onUploadLimitChange}
      />
      {!hasFieldErrors && error && (
        <p
          role="alert"
          aria-live="polite"
          className="text-[11px] text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}
