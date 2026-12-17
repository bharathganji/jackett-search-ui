import * as React from "react";

import { cn } from "@/lib/utils";

export interface SectionHeadingProps {
  id: string;
  as?: "h2" | "h3";
  icon?: React.ReactNode;
  iconContainerClassName?: string;
  showDivider?: boolean;
  className?: string;
  headingClassName?: string;
  children: React.ReactNode;
}

export function SectionHeading({
  id,
  as: HeadingTag = "h2",
  icon,
  iconContainerClassName,
  showDivider = false,
  className,
  headingClassName,
  children,
}: SectionHeadingProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      {icon && (
        <div
          aria-hidden="true"
          className={cn("p-2 bg-muted rounded-lg", iconContainerClassName)}
        >
          {icon}
        </div>
      )}
      <HeadingTag
        id={id}
        className={cn(
          "text-[11px] font-bold tracking-tight text-foreground/80 uppercase",
          headingClassName
        )}
      >
        {children}
      </HeadingTag>
      {showDivider && (
        <div className="h-[1px] flex-1 bg-border" aria-hidden="true" />
      )}
    </div>
  );
}
