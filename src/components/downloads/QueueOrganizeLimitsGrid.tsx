import { Input } from "@/components/ui/input";

export interface QueueOrganizeLimitsGridProps {
  id: string;
  ratioLimit: string;
  seedTimeLimit: string;
  downloadLimit: string;
  uploadLimit: string;
  disabled: boolean;
  error: string | null;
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
  error,
  onRatioChange,
  onSeedTimeChange,
  onDownloadLimitChange,
  onUploadLimitChange,
}: QueueOrganizeLimitsGridProps) {
  return (
    <div className="space-y-1.5 border-t border-border/50 pt-2">
      <p className="text-[11px] font-medium text-muted-foreground">
        Seeding &amp; Speed Limits
      </p>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label
            htmlFor={`${id}-ratio-limit`}
            className="text-[10px] font-medium text-muted-foreground"
          >
            Ratio Limit
          </label>
          <Input
            id={`${id}-ratio-limit`}
            type="number"
            min="0"
            step="0.1"
            value={ratioLimit}
            disabled={disabled}
            placeholder="Client default"
            onChange={(e) => onRatioChange(e.target.value)}
            className="h-8 text-xs font-mono"
          />
        </div>
        <div className="space-y-1">
          <label
            htmlFor={`${id}-seed-time-limit`}
            className="text-[10px] font-medium text-muted-foreground"
          >
            Seed Time (min)
          </label>
          <Input
            id={`${id}-seed-time-limit`}
            type="number"
            min="0"
            step="1"
            value={seedTimeLimit}
            disabled={disabled}
            placeholder="Client default"
            onChange={(e) => onSeedTimeChange(e.target.value)}
            className="h-8 text-xs font-mono"
          />
        </div>
        <div className="space-y-1">
          <label
            htmlFor={`${id}-dl-limit`}
            className="text-[10px] font-medium text-muted-foreground"
          >
            Download Limit (MB/s)
          </label>
          <Input
            id={`${id}-dl-limit`}
            type="number"
            min="0"
            step="0.5"
            value={downloadLimit}
            disabled={disabled}
            placeholder="Unlimited"
            onChange={(e) => onDownloadLimitChange(e.target.value)}
            className="h-8 text-xs font-mono"
          />
        </div>
        <div className="space-y-1">
          <label
            htmlFor={`${id}-ul-limit`}
            className="text-[10px] font-medium text-muted-foreground"
          >
            Upload Limit (MB/s)
          </label>
          <Input
            id={`${id}-ul-limit`}
            type="number"
            min="0"
            step="0.5"
            value={uploadLimit}
            disabled={disabled}
            placeholder="Unlimited"
            onChange={(e) => onUploadLimitChange(e.target.value)}
            className="h-8 text-xs font-mono"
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
