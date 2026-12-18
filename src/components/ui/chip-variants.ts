import { cva } from "class-variance-authority";

export const chipContainerVariants = cva("ui-chip", {
  variants: {
    variant: {
      suggestion: "ui-chip-suggestion",
      filter: "ui-chip-filter",
      filterActive: "ui-chip-filter-active",
      filterSuccessActive: "ui-chip-filter-success-active",
      filterDimmed: "ui-chip-filter-dimmed",
      filterZeroCount: "ui-chip-filter-zero-count",
      filterEmpty: "ui-chip-filter-empty",
      filterFailed: "ui-chip-filter-failed",
    },
  },
  defaultVariants: {
    variant: "suggestion",
  },
});
