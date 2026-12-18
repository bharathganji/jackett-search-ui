import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Input } from "./input";

describe("Input", () => {
  it("renders default size with semantic @layer components classes", () => {
    render(<Input placeholder="Search..." aria-label="Search" />);
    const input = screen.getByLabelText("Search");
    expect(input.className).toContain("ui-input");
    expect(input.className).toContain("ui-input-size-default");
  });

  it("renders compact sm size variant with semantic @layer components classes", () => {
    render(<Input size="sm" placeholder="tt0133093" aria-label="IMDb ID" />);
    const input = screen.getByLabelText("IMDb ID");
    expect(input.className).toContain("ui-input");
    expect(input.className).toContain("ui-input-size-sm");
  });

  it("appends custom utility className overrides after semantic component classes", () => {
    render(
      <Input
        size="sm"
        className="flex-1 min-w-0 w-auto font-mono"
        aria-label="Custom"
      />
    );
    const input = screen.getByLabelText("Custom");
    expect(input.className).toContain("ui-input");
    expect(input.className).toContain("w-auto");
    expect(input.className).toContain("font-mono");
  });
});
