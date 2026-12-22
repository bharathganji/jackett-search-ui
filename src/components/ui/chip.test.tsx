import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Chip } from "./chip";

describe("Chip", () => {
  it("wires accessible description and disclosure attributes onto the inner button", () => {
    const onClick = vi.fn();
    render(
      <Chip
        variant="filterFailed"
        description="Failed: HTTP 503 Service Unavailable"
        ariaExpanded={true}
        ariaControls="indexer-failure-popover"
        onClick={onClick}
      >
        nyaa
      </Chip>
    );

    const button = screen.getByRole("button", { name: "nyaa" });
    expect(button).toHaveAccessibleDescription(
      "Failed: HTTP 503 Service Unavailable"
    );
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(button).toHaveAttribute("aria-controls", "indexer-failure-popover");

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
