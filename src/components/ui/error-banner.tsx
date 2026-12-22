import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type ErrorBannerAnnounceMode =
  "inline-alert" | "inline-status" | "visual-only";

export interface ErrorBannerProps {
  announceMode: ErrorBannerAnnounceMode;
  message?: string | undefined;
  children?: ReactNode | undefined;
  icon?: ReactNode | undefined;
  action?: ReactNode | undefined;
  className?: string | undefined;
}

export function ErrorBanner({
  announceMode,
  message,
  children,
  icon,
  action,
  className,
}: ErrorBannerProps) {
  const content = children ?? message;
  if (!content) return null;

  const liveProps =
    announceMode === "inline-alert"
      ? { role: "alert" as const }
      : announceMode === "inline-status"
        ? {
            role: "status" as const,
            "aria-live": "polite" as const,
            "aria-atomic": true as const,
          }
        : {};

  return (
    <div
      {...liveProps}
      className={cn(
        "flex items-start justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-[11px] text-destructive",
        className
      )}
    >
      <div className="flex items-start gap-1.5 min-w-0">
        {icon}
        <span className="break-words">{content}</span>
      </div>
      {action}
    </div>
  );
}
