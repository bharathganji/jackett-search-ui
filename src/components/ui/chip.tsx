import * as React from "react";

import type { VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

import { chipContainerVariants } from "./chip-variants";

export interface ChipTrailingAction {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  title?: string;
  className?: string;
}

export interface ChipProps extends VariantProps<typeof chipContainerVariants> {
  children: React.ReactNode;
  onClick?: () => void;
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
  pressed,
  disabled = false,
  ariaDisabled = false,
  title,
  ariaLabel,
  className,
  buttonClassName,
  trailingAction,
}: ChipProps) {
  return (
    <div
      className={cn(chipContainerVariants({ variant }), "group", className)}
      title={title}
    >
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-disabled={ariaDisabled || undefined}
        aria-pressed={pressed}
        aria-label={ariaLabel}
        className={cn(
          "inline-flex items-center gap-2 min-h-6 min-w-6 rounded-full text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
          trailingAction ? "pl-3.5 pr-1.5 py-1.5" : "px-4 py-2",
          disabled && "cursor-not-allowed opacity-60",
          buttonClassName
        )}
      >
        {children}
      </button>
      {trailingAction && (
        <button
          type="button"
          onClick={trailingAction.onClick}
          aria-label={trailingAction.label}
          title={trailingAction.title ?? trailingAction.label}
          className={cn(
            "inline-flex items-center justify-center min-h-6 min-w-6 h-6 w-6 mr-1 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
            trailingAction.className
          )}
        >
          {trailingAction.icon}
        </button>
      )}
    </div>
  );
}
