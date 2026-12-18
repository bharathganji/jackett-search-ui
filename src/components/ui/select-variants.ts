import { cva } from "class-variance-authority";

export const selectVariants = cva("ui-select", {
  variants: {
    size: {
      default: "ui-select-size-default",
      sm: "ui-select-size-sm",
      pill: "ui-select-size-pill",
    },
  },
  defaultVariants: {
    size: "default",
  },
});
