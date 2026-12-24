import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface LiveStatusRegionProps {
  message?: string | undefined;
  children?: ReactNode | undefined;
  as?: "div" | "span" | "p" | undefined;
  politeness?: "polite" | "assertive" | undefined;
  srOnly?: boolean | undefined;
  className?: string | undefined;
  id?: string | undefined;
  ariaBusy?: boolean | undefined;
}

export function LiveStatusRegion({
  message,
  children,
  as = "div",
  politeness = "polite",
  srOnly = false,
  className,
  id,
  ariaBusy,
}: LiveStatusRegionProps) {
  const Tag = as;
  return (
    <Tag
      id={id}
      role={politeness === "assertive" ? "alert" : "status"}
      aria-live={politeness}
      aria-atomic="true"
      aria-busy={ariaBusy ? "true" : undefined}
      className={cn(srOnly && "sr-only", className)}
    >
      {children ?? message}
    </Tag>
  );
}
