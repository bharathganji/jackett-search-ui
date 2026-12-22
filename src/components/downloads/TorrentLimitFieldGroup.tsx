import { useId } from "react";

import { Input } from "@/components/ui/input";
import type {
  TorrentLimitFieldErrors,
  TorrentLimitFieldKey,
} from "@/lib/torrentLimits";

export interface TorrentLimitFieldGroupProps {
  idPrefix?: string | undefined;
  ratioLimit: string;
  seedTimeLimit: string;
  downloadLimit: string;
  uploadLimit: string;
  disabled?: boolean | undefined;
  errors?: TorrentLimitFieldErrors | undefined;
  inputSize?: "default" | "sm" | undefined;
  inputClassName?: string | undefined;
  onRatioChange: (value: string) => void;
  onSeedTimeChange: (value: string) => void;
  onDownloadLimitChange: (value: string) => void;
  onUploadLimitChange: (value: string) => void;
}

interface LimitFieldConfig {
  key: TorrentLimitFieldKey;
  idSuffix: string;
  label: string;
  step: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}

export function TorrentLimitFieldGroup({
  idPrefix,
  ratioLimit,
  seedTimeLimit,
  downloadLimit,
  uploadLimit,
  disabled = false,
  errors,
  inputSize = "sm",
  inputClassName = "font-mono text-[11px]",
  onRatioChange,
  onSeedTimeChange,
  onDownloadLimitChange,
  onUploadLimitChange,
}: TorrentLimitFieldGroupProps) {
  const generatedId = useId();
  const baseId = idPrefix ?? generatedId;

  const fields: LimitFieldConfig[] = [
    {
      key: "ratio",
      idSuffix: "ratio-limit",
      label: "Ratio Limit",
      step: "0.1",
      placeholder: "Client default",
      value: ratioLimit,
      onChange: onRatioChange,
    },
    {
      key: "seedTime",
      idSuffix: "seed-time-limit",
      label: "Seed Time (min)",
      step: "1",
      placeholder: "Client default",
      value: seedTimeLimit,
      onChange: onSeedTimeChange,
    },
    {
      key: "downloadLimit",
      idSuffix: "dl-limit",
      label: "Download Limit (MB/s)",
      step: "0.5",
      placeholder: "Unlimited",
      value: downloadLimit,
      onChange: onDownloadLimitChange,
    },
    {
      key: "uploadLimit",
      idSuffix: "ul-limit",
      label: "Upload Limit (MB/s)",
      step: "0.5",
      placeholder: "Unlimited",
      value: uploadLimit,
      onChange: onUploadLimitChange,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2">
      {fields.map((field) => {
        const inputId = `${baseId}-${field.idSuffix}`;
        const errorId = `${baseId}-${field.idSuffix}-error`;
        const fieldError = errors?.[field.key];

        return (
          <div key={field.key} className="space-y-1">
            <label
              htmlFor={inputId}
              className="block text-[10px] font-medium text-muted-foreground"
            >
              {field.label}
            </label>
            <Input
              id={inputId}
              size={inputSize}
              type="number"
              min="0"
              step={field.step}
              value={field.value}
              disabled={disabled}
              placeholder={field.placeholder}
              onChange={(e) => field.onChange(e.target.value)}
              aria-invalid={Boolean(fieldError) || undefined}
              aria-describedby={fieldError ? errorId : undefined}
              className={inputClassName}
            />
            {fieldError && (
              <p
                id={errorId}
                role="alert"
                aria-live="polite"
                className="text-[11px] leading-tight text-destructive"
              >
                {fieldError}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
