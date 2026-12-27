import type { ReactNode } from "react";

import type { SortDirection } from "@/hooks/useUrlSearchState";

interface SortPillButtonProps {
  label: string;
  icon?: ReactNode | undefined;
  active: boolean;
  direction: SortDirection;
  onClick: () => void;
}

export function SortPillButton({
  label,
  icon,
  active,
  direction,
  onClick,
}: SortPillButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
        active
          ? "bg-primary text-primary-foreground border-primary"
          : "bg-background text-muted-foreground border-control-border hover:text-foreground hover:border-control-border-primary"
      }`}
    >
      {icon}
      {label}
      {active && (
        <>
          <span aria-hidden="true">{direction === "asc" ? "↑" : "↓"}</span>
          <span className="sr-only">
            {direction === "asc" ? ", ascending" : ", descending"}
          </span>
        </>
      )}
    </button>
  );
}
