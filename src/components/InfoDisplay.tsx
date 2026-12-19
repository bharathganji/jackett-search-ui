import { Info, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface InfoDisplayProps {
  message: string;
  onRetry?: () => void;
  className?: string;
  variant?: "info" | "warning";
}

export function InfoDisplay({
  message,
  onRetry,
  className = "",
  variant = "info",
}: InfoDisplayProps) {
  const variantStyles = {
    info: "border-badge-info-border",
    warning: "border-badge-warning-soft-border",
  };

  const iconStyles = {
    info: "text-badge-info-foreground",
    warning: "text-badge-warning",
  };

  const textStyles = {
    info: "text-badge-info-foreground",
    warning: "text-badge-warning-soft-foreground",
  };

  return (
    <Card className={`${variantStyles[variant]} ${className}`}>
      <CardContent className="flex items-center gap-3 p-4">
        <Info
          className={`h-5 w-5 ${iconStyles[variant]} flex-shrink-0`}
          aria-hidden="true"
        />
        <div className="flex-1">
          <p className={`text-sm font-medium ${textStyles[variant]}`}>
            {variant === "info" ? "Information" : "Notice"}
          </p>
          <p className="text-sm text-muted-foreground">{message}</p>
        </div>
        {onRetry && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRetry}
            className="flex-shrink-0"
          >
            <RefreshCw className="h-4 w-4 mr-2" aria-hidden="true" />
            Retry
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
