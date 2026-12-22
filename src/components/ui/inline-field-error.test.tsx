import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { InlineFieldError } from "./inline-field-error";

describe("InlineFieldError", () => {
  it("renders nothing when both message and children are empty", () => {
    const { container } = render(<InlineFieldError id="field-err" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders polite status live region without conflicting role=alert", () => {
    render(
      <InlineFieldError id="year-err" message="Enter a year (1870–2100)." />
    );

    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("id", "year-err");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveAttribute("aria-atomic", "true");
    expect(status.tagName).toBe("P");
    expect(status).toHaveTextContent("Enter a year (1870–2100).");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("supports span element and assertive politeness", () => {
    render(
      <InlineFieldError as="span" politeness="assertive">
        Invalid limit
      </InlineFieldError>
    );

    const alert = screen.getByRole("alert");
    expect(alert.tagName).toBe("SPAN");
    expect(alert).toHaveAttribute("aria-live", "assertive");
    expect(alert).toHaveTextContent("Invalid limit");
  });
});
