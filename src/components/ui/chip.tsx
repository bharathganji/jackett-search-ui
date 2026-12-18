import * as React from "react";

import type { VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

import { chipContainerVariants } from "./chip-variants";

export interface ChipTrailingAction {
  label: string;
  icon: React.ReactNode;
  onClick?: () => void;
  href?: string;
  title?: string;
  className?: string;
}

export interface ChipProps extends VariantProps<typeof chipContainerVariants> {
  children: React.ReactNode;
  onClick?: () => void;
  buttonRef?: React.Ref<HTMLButtonElement> | undefined;
  pressed?: boolean;
  disabled?: boolean;
  ariaDisabled?: boolean;
  title?: string;
  ariaLabel?: string;
  className?: string;
  buttonClassName?: string;
  trailingAction?: ChipTrailingAction | undefined;
}

export function Chip({
  children,
  variant,
  onClick,
  buttonRef,
  pressed,
  disabled = false,
  ariaDisabled = false,
  title,
  ariaLabel,
  className,
  buttonClassName,
  trailingAction,
}: ChipProps) {
  const trailingBaseClasses = "ui-chip-trailing min-h-6 min-w-6";

  return (
    <div
      className={cn(chipContainerVariants({ variant }), "group", className)}
      title={title}
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-disabled={ariaDisabled || undefined}
        aria-pressed={pressed}
        aria-label={ariaLabel}
        className={cn(
          "ui-chip-btn",
          trailingAction ? "ui-chip-btn-with-trailing" : "ui-chip-btn-plain",
          disabled && "cursor-not-allowed opacity-60",
          buttonClassName
        )}
      >
        {children}
      </button>
      {trailingAction &&
        (trailingAction.href ? (
          <a
            href={trailingAction.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={trailingAction.label}
            title={trailingAction.title ?? trailingAction.label}
            className={cn(trailingBaseClasses, trailingAction.className)}
          >
            {trailingAction.icon}
          </a>
        ) : (
          <button
            type="button"
            onClick={trailingAction.onClick}
            aria-label={trailingAction.label}
            title={trailingAction.title ?? trailingAction.label}
            className={cn(trailingBaseClasses, trailingAction.className)}
          >
            {trailingAction.icon}
          </button>
        ))}
    </div>
  );
}
