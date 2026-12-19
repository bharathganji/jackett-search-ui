import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { QualityWeightSlider } from "./QualityWeightSlider";

describe("QualityWeightSlider", () => {
  it("renders label, formatted value, and calls onChange and onCommit", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    render(
      <QualityWeightSlider
        label="2160p"
        value={24}
        disabled={false}
        onChange={onChange}
        onCommit={onCommit}
      />
    );

    expect(screen.getByText("+24")).toBeInTheDocument();
    const slider = screen.getByLabelText("2160p weight");
    fireEvent.change(slider, { target: { value: "30" } });
    expect(onChange).toHaveBeenCalledWith(30);

    fireEvent.blur(slider);
    expect(onCommit).toHaveBeenCalledTimes(1);
  });
});
