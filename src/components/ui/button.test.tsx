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

  it("omits native disabled, sets aria-disabled and aria-busy, keeps focus, and blocks click/submit when pending is true", () => {
    const onClick = vi.fn();
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());

    render(
      <form onSubmit={onSubmit}>
        <Button type="submit" pending disabled onClick={onClick}>
          Apply
        </Button>
      </form>
    );

    const button = screen.getByRole("button", { name: "Apply" });
    expect(button).not.toBeDisabled();
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAttribute("aria-busy", "true");

    button.focus();
    expect(document.activeElement).toBe(button);

    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("omits aria-busy when pending is false and preserves ariaDisabled", () => {
    render(
      <Button type="button" pending={false} ariaDisabled={true}>
        Send
      </Button>
    );

    const button = screen.getByRole("button", { name: "Send" });
    expect(button).not.toBeDisabled();
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toHaveAttribute("aria-busy");
  });
});
