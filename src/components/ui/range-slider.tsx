import { type InputHTMLAttributes, forwardRef } from "react";

import { cn } from "@/lib/utils";

export type RangeSliderProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
>;

export const RangeSlider = forwardRef<HTMLInputElement, RangeSliderProps>(
  function RangeSlider({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        type="range"
        className={cn("ui-range", className)}
        {...props}
      />
    );
  }
);
