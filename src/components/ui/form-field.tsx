import { type ReactNode, useId } from "react";

import { cn } from "@/lib/utils";

import { InlineFieldError } from "./inline-field-error";

export interface FormFieldRenderProps {
  id: string;
  describedBy: string | undefined;
  invalid: boolean;
}

export interface FormFieldProps {
  id?: string | undefined;
  label: string;
  density?: "default" | "compact" | undefined;
  hint?: string | undefined;
  error?: string | undefined;
  className?: string | undefined;
  labelClassName?: string | undefined;
  children: (props: FormFieldRenderProps) => ReactNode;
}

export function FormField({
  id,
  label,
  density = "default",
  hint,
  error,
  className,
  labelClassName,
  children,
}: FormFieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div
      className={cn(
        density === "compact" ? "space-y-1" : "space-y-1.5",
        className
      )}
    >
      <label
        htmlFor={fieldId}
        className={cn(
          "block text-[11px] font-semibold text-muted-foreground",
          density === "compact" && "leading-none",
          labelClassName
        )}
      >
        {label}
      </label>
      {children({ id: fieldId, describedBy, invalid: Boolean(error) })}
      {hint && (
        <p
          id={hintId}
          className="text-[11px] leading-tight text-muted-foreground"
        >
          {hint}
        </p>
      )}
      {error && <InlineFieldError id={errorId} message={error} />}
    </div>
  );
}
