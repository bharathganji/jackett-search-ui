import * as React from "react";

import { Button, type ButtonProps } from "./button";

export interface PopoverTriggerButtonProps extends ButtonProps {
  open: boolean;
  controlsId: string;
  hasPopup?: "dialog" | "listbox" | "menu" | "grid" | "tree" | true | undefined;
}

export const PopoverTriggerButton = React.forwardRef<
  HTMLButtonElement,
  PopoverTriggerButtonProps
>(
  (
    { open, controlsId, hasPopup = "dialog", type = "button", ...props },
    ref
  ) => {
    return (
      <Button
        ref={ref}
        type={type}
        aria-expanded={open}
        aria-controls={open ? controlsId : undefined}
        aria-haspopup={hasPopup}
        {...props}
      />
    );
  }
);

PopoverTriggerButton.displayName = "PopoverTriggerButton";
