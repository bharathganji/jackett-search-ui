import { cva } from "class-variance-authority";

export const inputVariants = cva("ui-input", {
  variants: {
    size: {
      default: "ui-input-size-default",
      sm: "ui-input-size-sm",
    },
  },
  defaultVariants: {
    size: "default",
  },
});
