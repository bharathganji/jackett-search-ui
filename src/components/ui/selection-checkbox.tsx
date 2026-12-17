import * as React from "react";
import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

export interface SelectionCheckboxProps {
  checked: boolean;
  indeterminate?: boolean | undefined;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onClick?: ((event: React.MouseEvent<HTMLInputElement>) => void) | undefined;
  ariaLabel: string;
  title?: string | undefined;
  size?: "desktop" | "mobile" | undefined;
  disabled?: boolean | undefined;
  className?: string | undefined;
  inputClassName?: string | undefined;
  inputRef?: React.Ref<HTMLInputElement> | undefined;
}

export function SelectionCheckbox({
  checked,
  indeterminate = false,
  onChange,
  onClick,
  ariaLabel,
  title,
  size = "desktop",
  disabled = false,
  className,
  inputClassName,
  inputRef,
}: SelectionCheckboxProps) {
  const internalRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (internalRef.current) {
      internalRef.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  const setRefs = (node: HTMLInputElement | null) => {
    internalRef.current = node;
    if (typeof inputRef === "function") {
      inputRef(node);
    } else if (inputRef && typeof inputRef === "object") {
      (inputRef as React.MutableRefObject<HTMLInputElement | null>).current =
        node;
    }
  };

  return (
    <label
      title={title}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "inline-flex items-center justify-center cursor-pointer select-none rounded",
        size === "mobile" ? "min-h-[44px] min-w-[32px]" : "min-h-6 min-w-6",
        disabled && "cursor-not-allowed opacity-50",
        className
      )}
    >
      <input
        ref={setRefs}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        onClick={onClick}
        disabled={disabled}
        aria-label={ariaLabel}
        className={cn(
          "h-4 w-4 rounded border-border accent-primary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
          inputClassName
        )}
      />
    </label>
  );
}
