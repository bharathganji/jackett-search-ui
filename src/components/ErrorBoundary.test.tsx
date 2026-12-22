import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ErrorBoundary } from "./ErrorBoundary";

function ThrowingChild(): never {
  throw new Error("Boom during render");
}

describe("ErrorBoundary", () => {
  it("renders fallback UI when a child throws during render", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <ThrowingChild />
      </ErrorBoundary>
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    const details = screen.getByRole("region", { name: "Error details" });
    expect(details.tagName).toBe("PRE");
    expect(details).toHaveAttribute("tabindex", "0");
    expect(details).toHaveTextContent("Boom during render");
    expect(
      screen.getByRole("button", { name: /refresh page/i })
    ).toBeInTheDocument();

    consoleSpy.mockRestore();
  });
});
