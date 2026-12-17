import { cva } from "class-variance-authority";

export const chipContainerVariants = cva(
  "inline-flex items-center rounded-full border transition-all duration-300",
  {
    variants: {
      variant: {
        suggestion: "bg-muted/50 hover:bg-muted border-border",
        filter:
          "bg-background border-border/40 hover:border-primary/40 hover:bg-primary/5 shadow-sm",
        filterActive:
          "bg-primary text-primary-foreground border-primary scale-[1.02] shadow-sm",
        filterSuccessActive:
          "bg-badge-success text-badge-success-foreground border-badge-success shadow-sm",
        filterDimmed:
          "bg-secondary/25 border-border/60 text-muted-foreground hover:border-primary/40 hover:bg-secondary/40",
        filterZeroCount:
          "bg-background border-border/50 text-muted-foreground hover:border-primary/40 hover:bg-muted/50",
        filterEmpty: "bg-background/60 border-border/40 text-muted-foreground",
        filterFailed:
          "bg-destructive/10 border-destructive/40 text-destructive",
      },
    },
    defaultVariants: {
      variant: "suggestion",
    },
  }
);
