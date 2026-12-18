import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";

import { cn } from "@/lib/utils";

import { Badge } from "./badge";

export type StatusIndicatorTone = "success" | "warning" | "danger" | "info";

export interface StatusIndicatorProps {
  tone: StatusIndicatorTone;
  label: string;
  compactResponsive?: boolean | undefined;
  inline?: boolean | undefined;
  className?: string | undefined;
}

const TONE_CONFIG: Record<
  StatusIndicatorTone,
  {
    badgeVariant: "successSoft" | "warningSoft" | "destructive" | "info";
    iconClassName: string;
    Icon: typeof CheckCircle2;
  }
> = {
  success: {
    badgeVariant: "successSoft",
    iconClassName: "text-badge-success",
    Icon: CheckCircle2,
  },
  warning: {
    badgeVariant: "warningSoft",
    iconClassName: "text-badge-warning",
    Icon: AlertTriangle,
  },
  danger: {
    badgeVariant: "destructive",
    iconClassName: "text-destructive-foreground",
    Icon: XCircle,
  },
  info: {
    badgeVariant: "info",
    iconClassName: "text-badge-info-foreground",
    Icon: Info,
  },
};

export function StatusIndicator({
  tone,
  label,
  compactResponsive = false,
  inline = false,
  className,
}: StatusIndicatorProps) {
  const { badgeVariant, iconClassName, Icon } = TONE_CONFIG[tone];

  if (inline) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 text-[11px] font-semibold",
          className
        )}
      >
        <Icon
          className={cn("h-3.5 w-3.5 shrink-0", iconClassName)}
          aria-hidden="true"
        />
        <span className={compactResponsive ? "sr-only md:not-sr-only" : ""}>
          {label}
        </span>
      </span>
    );
  }

  return (
    <Badge
      as="span"
      variant={badgeVariant}
      className={cn(
        "rounded-full px-2 py-0.5 text-[10px] gap-1 shrink-0",
        className
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span className={compactResponsive ? "sr-only md:not-sr-only" : ""}>
        {label}
      </span>
    </Badge>
  );
}
