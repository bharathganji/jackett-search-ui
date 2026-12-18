import { cva } from "class-variance-authority";

export const buttonVariants = cva("ui-btn", {
  variants: {
    variant: {
      default: "ui-btn-default",
      destructive: "ui-btn-destructive",
      outline: "ui-btn-outline",
      secondary: "ui-btn-secondary",
      ghost: "ui-btn-ghost",
      link: "ui-btn-link",
      success: "ui-btn-success",
    },
    size: {
      default: "ui-btn-size-default",
      sm: "ui-btn-size-sm",
      lg: "ui-btn-size-lg",
      icon: "ui-btn-size-icon",
      minIcon: "ui-btn-size-min-icon",
    },
  },
  defaultVariants: {
    variant: "default",
    size: "default",
  },
});
