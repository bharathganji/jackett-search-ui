import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Input } from "./input";

describe("Input", () => {
  it("renders default size with full-opacity placeholder classes", () => {
    render(<Input placeholder="Search..." aria-label="Search" />);
    const input = screen.getByLabelText("Search");
    expect(input.className).toContain("h-9");
    expect(input.className).toContain("placeholder:text-muted-foreground");
    expect(input.className).toContain("placeholder:opacity-100");
    expect(input.className).not.toContain(
      "placeholder:text-muted-foreground/70"
    );
  });

  it("renders compact sm size variant with explicit background and full-opacity placeholder", () => {
    render(<Input size="sm" placeholder="tt0133093" aria-label="IMDb ID" />);
    const input = screen.getByLabelText("IMDb ID");
    expect(input.className).toContain("h-8");
    expect(input.className).toContain("rounded-lg");
    expect(input.className).toContain("bg-background");
    expect(input.className).toContain("text-xs");
    expect(input.className).toContain("placeholder:text-muted-foreground");
    expect(input.className).toContain("placeholder:opacity-100");
    expect(input.className).not.toContain(
      "placeholder:text-muted-foreground/70"
    );
  });

  it("merges custom className overrides cleanly", () => {
    render(
      <Input
        size="sm"
        className="flex-1 min-w-0 w-auto font-mono"
        aria-label="Custom"
      />
    );
    const input = screen.getByLabelText("Custom");
    expect(input.className).toContain("w-auto");
    expect(input.className).not.toContain("w-full");
    expect(input.className).toContain("font-mono");
  });
});
