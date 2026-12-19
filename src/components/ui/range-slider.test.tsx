import { createRef } from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { RangeSlider } from "./range-slider";

describe("RangeSlider", () => {
  it("renders a native range input with the shared ui-range primitive class", () => {
    const onChange = vi.fn();
    render(
      <RangeSlider
        aria-label="1080p weight"
        min={-60}
        max={80}
        step={2}
        value={24}
        onChange={onChange}
        className="flex-1"
      />
    );

    const slider = screen.getByRole("slider", { name: "1080p weight" });
    expect(slider).toHaveAttribute("type", "range");
    expect(slider).toHaveClass("ui-range", "flex-1");
    expect(slider).toHaveValue("24");

    fireEvent.change(slider, { target: { value: "30" } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("forwards ref and disabled state", () => {
    const ref = createRef<HTMLInputElement>();
    render(
      <RangeSlider ref={ref} aria-label="Disabled slider" value={0} disabled />
    );

    expect(ref.current).toBeInstanceOf(HTMLInputElement);
    expect(ref.current).toBeDisabled();
  });
});
