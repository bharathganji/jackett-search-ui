import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { LiveStatusRegion } from "./live-status-region";

export interface InlineFieldErrorProps {
  id?: string | undefined;
  message?: string | undefined;
  children?: ReactNode | undefined;
  as?: "span" | "p" | undefined;
  politeness?: "polite" | "assertive" | undefined;
  className?: string | undefined;
}

export function InlineFieldError({
  id,
  message,
  children,
  as = "p",
  politeness = "polite",
  className,
}: InlineFieldErrorProps) {
  const content = children ?? message;
  if (!content) return null;

  return (
    <LiveStatusRegion
      id={id}
      as={as}
      politeness={politeness}
      className={cn("text-[11px] leading-tight text-destructive", className)}
    >
      {content}
    </LiveStatusRegion>
  );
}
