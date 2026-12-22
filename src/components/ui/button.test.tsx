import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Button } from "./button";

describe("Button", () => {
  it("keeps ariaDisabled buttons focusable, suppresses onClick, wires description, and calls onDisabledClick", () => {
    const onClick = vi.fn();
    const onDisabledClick = vi.fn();

    render(
      <Button
        type="button"
        ariaDisabled
        description="Wait for search to finish before marking seen."
        onClick={onClick}
        onDisabledClick={onDisabledClick}
      >
        Mark seen
      </Button>
    );

    const button = screen.getByRole("button", { name: "Mark seen" });
    expect(button).not.toBeDisabled();
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAccessibleDescription(
      "Wait for search to finish before marking seen."
    );

    button.focus();
    expect(document.activeElement).toBe(button);

    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(onDisabledClick).toHaveBeenCalledTimes(1);
  });

  it("invokes onClick normally when ariaDisabled is false", () => {
    const onClick = vi.fn();

    render(
      <Button type="button" onClick={onClick}>
        Submit
      </Button>
    );

    const button = screen.getByRole("button", { name: "Submit" });
    expect(button).not.toHaveAttribute("aria-disabled");

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
