import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SortPillButton } from "./SortPillButton";

describe("SortPillButton", () => {
  it("exposes aria-pressed and sr-only direction text when active", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    const { rerender } = render(
      <SortPillButton
        label="Best Match"
        active={false}
        direction="desc"
        onClick={onClick}
      />
    );

    const button = screen.getByRole("button", { name: "Best Match" });
    expect(button).toHaveAttribute("aria-pressed", "false");

    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <SortPillButton
        label="Best Match"
        active
        direction="desc"
        onClick={onClick}
      />
    );
    const activeDesc = screen.getByRole("button", {
      name: "Best Match, descending",
    });
    expect(activeDesc).toHaveAttribute("aria-pressed", "true");
    expect(activeDesc.querySelector('[aria-hidden="true"]')).toHaveTextContent(
      "↓"
    );

    rerender(
      <SortPillButton
        label="Best Match"
        active
        direction="asc"
        onClick={onClick}
      />
    );
    const activeAsc = screen.getByRole("button", {
      name: "Best Match, ascending",
    });
    expect(activeAsc).toHaveAttribute("aria-pressed", "true");
    expect(activeAsc.querySelector('[aria-hidden="true"]')).toHaveTextContent(
      "↑"
    );
  });
});
