import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusIndicator } from "./status-indicator";

describe("StatusIndicator", () => {
  it("renders a badge with a non-color icon and visible text by default", () => {
    const { container } = render(
      <StatusIndicator tone="success" label="Connected" />
    );
    expect(screen.getByText("Connected")).toBeInTheDocument();
    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute("aria-hidden", "true");
  });

  it("supports compactResponsive mode using sr-only on narrow viewports", () => {
    render(
      <StatusIndicator tone="warning" label="Offline" compactResponsive />
    );
    const labelEl = screen.getByText("Offline");
    expect(labelEl.className).toContain("sr-only");
    expect(labelEl.className).toContain("md:not-sr-only");
  });

  it("renders inline danger and info variants", () => {
    const { container } = render(
      <>
        <StatusIndicator tone="danger" label="Suspicious" />
        <StatusIndicator tone="info" label="Syncing" inline />
      </>
    );
    expect(screen.getByText("Suspicious")).toBeInTheDocument();
    expect(screen.getByText("Syncing")).toBeInTheDocument();
    expect(container.querySelectorAll("svg").length).toBe(2);
  });
});
