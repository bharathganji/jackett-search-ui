import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Chip } from "./chip";

describe("Chip", () => {
  it("omits aria-disabled when ariaExpanded is defined on a disclosure chip", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <Chip ariaDisabled ariaExpanded={false}>
        Failed indexer
      </Chip>
    );

    const btn = screen.getByRole("button", { name: "Failed indexer" });
    expect(btn).toHaveAttribute("aria-expanded", "false");
    expect(btn).not.toHaveAttribute("aria-disabled");
    warnSpy.mockRestore();
  });

  it("keeps aria-disabled on non-disclosure chips", () => {
    render(
      <Chip ariaDisabled pressed={false}>
        Empty indexer
      </Chip>
    );

    const btn = screen.getByRole("button", { name: "Empty indexer" });
    expect(btn).toHaveAttribute("aria-disabled", "true");
    expect(btn).toHaveAttribute("aria-pressed", "false");
  });
});
