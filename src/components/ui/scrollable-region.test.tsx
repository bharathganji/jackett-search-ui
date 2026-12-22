import { render, screen } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, it } from "vitest";

import { ScrollableRegion } from "./scrollable-region";

describe("ScrollableRegion", () => {
  it("renders a focusable region div with aria-label and focus-visible ring by default", async () => {
    const { container } = render(
      <ScrollableRegion
        aria-label="Scrollable details"
        className="max-h-40 overflow-y-auto"
      >
        <p>Line 1</p>
        <p>Line 2</p>
      </ScrollableRegion>
    );

    const region = screen.getByRole("region", { name: "Scrollable details" });
    expect(region.tagName).toBe("DIV");
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region.className).toContain("focus-visible:ring-2");
    expect(region.className).toContain("focus-visible:outline-transparent");
    expect(region.className).toContain("max-h-40");

    const results = await axe.run(container);
    expect(results.violations).toHaveLength(0);
  });

  it("preserves native list semantics when rendered as ul or ol", async () => {
    const { container } = render(
      <div>
        <h2 id="list-heading">Items</h2>
        <ScrollableRegion as="ul" aria-labelledby="list-heading">
          <li>First</li>
          <li>Second</li>
        </ScrollableRegion>
        <ScrollableRegion as="ol" aria-label="Ordered items">
          <li>One</li>
        </ScrollableRegion>
      </div>
    );

    const ul = screen.getByRole("list", { name: "Items" });
    expect(ul.tagName).toBe("UL");
    expect(ul).toHaveAttribute("tabindex", "0");
    expect(ul).not.toHaveAttribute("role");

    const ol = screen.getByRole("list", { name: "Ordered items" });
    expect(ol.tagName).toBe("OL");
    expect(ol).toHaveAttribute("tabindex", "0");
    expect(ol).not.toHaveAttribute("role");

    const results = await axe.run(container);
    expect(results.violations).toHaveLength(0);
  });

  it("supports as='pre' with default region role and allows overriding role", async () => {
    const { container } = render(
      <div>
        <ScrollableRegion as="pre" aria-label="Stack trace">
          Error: example stack trace
        </ScrollableRegion>
        <ScrollableRegion
          as="div"
          role="group"
          aria-label="Custom role container"
        >
          <p>Grouped content</p>
        </ScrollableRegion>
      </div>
    );

    const pre = screen.getByRole("region", { name: "Stack trace" });
    expect(pre.tagName).toBe("PRE");
    expect(pre).toHaveAttribute("tabindex", "0");
    expect(pre.className).toContain("focus-visible:ring-2");

    const group = screen.getByRole("group", { name: "Custom role container" });
    expect(group.tagName).toBe("DIV");
    expect(group).toHaveAttribute("tabindex", "0");

    const results = await axe.run(container);
    expect(results.violations).toHaveLength(0);
  });
});
