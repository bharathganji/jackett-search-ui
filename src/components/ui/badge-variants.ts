import { cva } from "class-variance-authority";

export const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground shadow hover:bg-primary/80",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground shadow hover:bg-destructive/80",
        outline: "text-foreground",
        info: "border-badge-info-border bg-badge-info text-badge-info-foreground",
        success:
          "border-transparent bg-badge-success text-badge-success-foreground",
        successSoft:
          "border-badge-success-soft-border bg-badge-success-soft text-badge-success-soft-foreground",
        warning:
          "border-transparent bg-badge-warning text-badge-warning-foreground",
        warningSoft:
          "border-badge-warning-soft-border bg-badge-warning-soft text-badge-warning-soft-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);
