import { cva } from "class-variance-authority";

export const inputVariants = cva(
  "flex w-full border border-input text-foreground shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground placeholder:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      size: {
        default: "h-9 rounded-md bg-transparent px-3 py-1 text-base md:text-sm",
        sm: "h-8 rounded-lg bg-background px-2.5 text-xs",
      },
    },
    defaultVariants: {
      size: "default",
    },
  }
);
