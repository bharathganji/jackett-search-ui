import { cva } from "class-variance-authority";

export const badgeVariants = cva("ui-badge", {
  variants: {
    variant: {
      default: "ui-badge-default",
      secondary: "ui-badge-secondary",
      destructive: "ui-badge-destructive",
      outline: "ui-badge-outline",
      info: "ui-badge-info",
      success: "ui-badge-success",
      successSoft: "ui-badge-success-soft",
      warning: "ui-badge-warning",
      warningSoft: "ui-badge-warning-soft",
      destructiveSoft: "ui-badge-destructive-soft",
      primarySoft: "ui-badge-primary-soft",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});
