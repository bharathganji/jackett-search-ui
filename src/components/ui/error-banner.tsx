import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type ErrorBannerAnnounceMode =
  "inline-alert" | "inline-status" | "visual-only";

export interface ErrorBannerProps {
  announceMode: ErrorBannerAnnounceMode;
  title?: string | undefined;
  message?: string | undefined;
  children?: ReactNode | undefined;
  icon?: ReactNode | undefined;
  action?: ReactNode | undefined;
  layout?: "inline" | "stacked" | undefined;
  className?: string | undefined;
}

export function ErrorBanner({
  announceMode,
  title,
  message,
  children,
  icon,
  action,
  layout = "inline",
  className,
}: ErrorBannerProps) {
  const content = children ?? message;
  if (!content && !title) return null;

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
      className={cn(
        layout === "stacked"
          ? "flex flex-col items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-xs text-destructive"
          : "flex items-start justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-[11px] text-destructive",
        className
      )}
    >
      <div
        {...liveProps}
        className={cn(
          "flex items-start min-w-0",
          layout === "stacked" ? "gap-2" : "gap-1.5"
        )}
      >
        {icon}
        {title ? (
          <div className="space-y-1 min-w-0">
            <p className="font-semibold break-words">{title}</p>
            {content && <p className="opacity-90 break-words">{content}</p>}
          </div>
        ) : (
          <span className="break-words">{content}</span>
        )}
      </div>
      {action}
    </div>
  );
}
