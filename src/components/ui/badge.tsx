import * as React from "react";

import type { VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

import { badgeVariants } from "./badge-variants";

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLElement>,
    VariantProps<typeof badgeVariants> {
  as?: "div" | "span" | undefined;
}

function Badge({ className, variant, as = "div", ...props }: BadgeProps) {
  const Component = as;
  return (
    <Component
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge };
