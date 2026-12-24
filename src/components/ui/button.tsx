import * as React from "react";

import type { VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

import { buttonVariants } from "./button-variants";

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  ariaDisabled?: boolean | undefined;
  pending?: boolean | undefined;
  description?: string | undefined;
  onDisabledClick?: React.MouseEventHandler<HTMLButtonElement> | undefined;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      ariaDisabled = false,
      pending = false,
      disabled,
      description,
      onDisabledClick,
      onClick,
      "aria-disabled": ariaDisabledProp,
      "aria-busy": ariaBusyProp,
      "aria-describedby": ariaDescribedByProp,
      children,
      ...props
    },
    ref
  ) => {
    const descriptionId = React.useId();
    const isAriaDisabled =
      pending ||
      ariaDisabled ||
      ariaDisabledProp === true ||
      ariaDisabledProp === "true";
    const mergedClassName = cn(buttonVariants({ variant, size, className }));
    const describedBy = description
      ? ariaDescribedByProp
        ? `${ariaDescribedByProp} ${descriptionId}`
        : descriptionId
      : ariaDescribedByProp;

    const handleClick: React.MouseEventHandler<HTMLButtonElement> | undefined =
      pending
        ? (event) => {
            event.preventDefault();
          }
        : isAriaDisabled
          ? (event) => {
              if (onDisabledClick) {
                onDisabledClick(event);
              } else {
                event.preventDefault();
              }
            }
          : onClick;

    const sharedProps = {
      ...props,
      ref,
      disabled: pending ? undefined : disabled,
      "aria-disabled": isAriaDisabled ? true : ariaDisabledProp,
      "aria-busy": pending ? true : ariaBusyProp,
      "aria-describedby": describedBy,
      onClick: handleClick,
    };

    const element =
      asChild && React.isValidElement<Record<string, unknown>>(children) ? (
        React.cloneElement(children, {
          ...sharedProps,
          className: cn(
            mergedClassName,
            typeof children.props.className === "string"
              ? children.props.className
              : undefined
          ),
        })
      ) : (
        <button {...sharedProps} className={mergedClassName}>
          {children}
        </button>
      );

    return description ? (
      <>
        {element}
        <span id={descriptionId} className="sr-only">
          {description}
        </span>
      </>
    ) : (
      element
    );
  }
);
Button.displayName = "Button";

export { Button };
