import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type ScrollableRegionElement = "div" | "ul" | "ol";

type AccessibleNameProps =
  | {
      "aria-label": string;
      "aria-labelledby"?: string | undefined;
    }
  | {
      "aria-label"?: string | undefined;
      "aria-labelledby": string;
    };

export type ScrollableRegionProps = AccessibleNameProps & {
  as?: ScrollableRegionElement | undefined;
  children: ReactNode;
  className?: string | undefined;
  id?: string | undefined;
  tabIndex?: number | undefined;
  role?: string | undefined;
};

export function ScrollableRegion({
  as = "div",
  children,
  className,
  id,
  tabIndex = 0,
  role,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
}: ScrollableRegionProps) {
  const Tag = as;
  const resolvedRole = as === "div" ? (role ?? "region") : role;

  return (
    <Tag
      id={id}
      tabIndex={tabIndex}
      role={resolvedRole}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className={cn(
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-transparent focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      {children}
    </Tag>
  );
}
