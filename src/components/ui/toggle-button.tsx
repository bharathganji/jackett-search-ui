import * as React from "react";

import { Button, type ButtonProps } from "./button";

export interface ToggleButtonProps extends Omit<
  ButtonProps,
  "type" | "aria-pressed" | "aria-label"
> {
  pressed: boolean;
  /**
   * Static accessible name for icon-only toggle buttons. Keep constant across
   * pressed states so assistive technologies do not announce inverted verbs.
   */
  label?: string | undefined;
}

const ToggleButton = React.forwardRef<HTMLButtonElement, ToggleButtonProps>(
  ({ pressed, label, ...props }, ref) => (
    <Button
      ref={ref}
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      {...props}
    />
  )
);
ToggleButton.displayName = "ToggleButton";

export { ToggleButton };
