import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LiveStatusRegion } from "./live-status-region";

describe("LiveStatusRegion", () => {
  it("renders a polite status region with aria-atomic=true by default", () => {
    const { rerender } = render(<LiveStatusRegion message="" />);
    const region = screen.getByRole("status");
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(region).toHaveAttribute("aria-atomic", "true");
    expect(region).toHaveTextContent("");

    rerender(<LiveStatusRegion message="Checked 3 saved searches." />);
    expect(region).toHaveTextContent("Checked 3 saved searches.");
  });

  it("supports assertive alerts and sr-only presentation", () => {
    render(
      <LiveStatusRegion politeness="assertive" srOnly message="Search failed" />
    );
    const alert = screen.getByRole("alert");
    expect(alert).toHaveAttribute("aria-live", "assertive");
    expect(alert).toHaveAttribute("aria-atomic", "true");
    expect(alert.className).toContain("sr-only");
    expect(alert).toHaveTextContent("Search failed");
  });
});
