import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ToggleButton } from "./toggle-button";

describe("ToggleButton", () => {
  it("renders a native button with type=button, aria-pressed, and static label", () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <ToggleButton pressed={false} label="Save item" onClick={onClick}>
        Icon
      </ToggleButton>
    );

    const btn = screen.getByRole("button", { name: "Save item" });
    expect(btn).toHaveAttribute("type", "button");
    expect(btn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <ToggleButton pressed={true} label="Save item" onClick={onClick}>
        Icon
      </ToggleButton>
    );
    expect(screen.getByRole("button", { name: "Save item" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });

  it("supports visible text children without an aria-label override", () => {
    render(<ToggleButton pressed={true}>Bypass release rules</ToggleButton>);
    const btn = screen.getByRole("button", { name: "Bypass release rules" });
    expect(btn).toHaveAttribute("aria-pressed", "true");
    expect(btn).not.toHaveAttribute("aria-label");
  });
});
