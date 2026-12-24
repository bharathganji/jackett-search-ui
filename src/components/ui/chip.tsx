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
  pressed?: boolean | undefined;
  disabled?: boolean;
  ariaDisabled?: boolean;
  title?: string | undefined;
  ariaLabel?: string | undefined;
  description?: string | undefined;
  ariaDescribedBy?: string | undefined;
  ariaExpanded?: boolean | undefined;
  ariaControls?: string | undefined;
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
  description,
  ariaDescribedBy,
  ariaExpanded,
  ariaControls,
  className,
  buttonClassName,
  trailingAction,
}: ChipProps) {
  const descriptionId = React.useId();
  const trailingBaseClasses = "ui-chip-trailing min-h-6 min-w-6";
  const describedBy =
    [ariaDescribedBy, description ? descriptionId : undefined]
      .filter(Boolean)
      .join(" ") || undefined;
  const isDisclosure = ariaExpanded !== undefined;
  if (import.meta.env.DEV && isDisclosure && ariaDisabled) {
    console.warn(
      "Chip: ariaDisabled cannot be paired with ariaExpanded on a disclosure trigger."
    );
  }
  const effectiveAriaDisabled = isDisclosure
    ? undefined
    : ariaDisabled || undefined;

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
        aria-disabled={effectiveAriaDisabled}
        aria-pressed={pressed}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        aria-expanded={ariaExpanded}
        aria-controls={ariaControls}
        className={cn(
          "ui-chip-btn",
          trailingAction ? "ui-chip-btn-with-trailing" : "ui-chip-btn-plain",
          disabled && "cursor-not-allowed opacity-60",
          buttonClassName
        )}
      >
        {children}
      </button>
      {description && (
        <span id={descriptionId} className="sr-only">
          {description}
        </span>
      )}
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
