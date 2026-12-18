import * as React from "react";

import { X } from "lucide-react";

import { cn } from "@/lib/utils";

import { Button } from "./button";
import { Input } from "./input";

export interface SearchInputProps extends Omit<
  React.ComponentProps<typeof Input>,
  "value"
> {
  label: string;
  value: string;
  leadingIcon?: React.ReactNode;
  leadingIconClassName?: string;
  onClear?: () => void;
  clearLabel?: string;
  clearButtonClassName?: string;
  inputClassName?: string;
}

const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  (
    {
      id,
      label,
      value,
      leadingIcon,
      leadingIconClassName,
      onClear,
      clearLabel = "Clear",
      clearButtonClassName,
      className,
      inputClassName,
      disabled,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    return (
      <div className={cn("ui-search-input-wrap group", className)}>
        <label htmlFor={inputId} className="sr-only">
          {label}
        </label>
        <Input
          ref={ref}
          id={inputId}
          value={value}
          disabled={disabled}
          className={inputClassName}
          {...props}
        />
        {leadingIcon && (
          <div
            aria-hidden="true"
            className={cn("ui-search-input-icon", leadingIconClassName)}
          >
            {leadingIcon}
          </div>
        )}
        {onClear && value && !disabled && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={clearLabel}
            title={clearLabel}
            onClick={onClear}
            className={cn("ui-search-input-clear", clearButtonClassName)}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>
    );
  }
);
SearchInput.displayName = "SearchInput";

export { SearchInput };
