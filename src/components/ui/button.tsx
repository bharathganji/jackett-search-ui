import * as React from "react";

import type { VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

import { buttonVariants } from "./button-variants";

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, children, ...props }, ref) => {
    const mergedClassName = cn(buttonVariants({ variant, size, className }));
    if (asChild && React.isValidElement<Record<string, unknown>>(children)) {
      const childClassName =
        typeof children.props.className === "string"
          ? children.props.className
          : undefined;
      return React.cloneElement(children, {
        ...props,
        ref,
        className: cn(mergedClassName, childClassName),
      });
    }
    return (
      <button className={mergedClassName} ref={ref} {...props}>
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

export { Button };
