import { type ReactElement, lazy } from "react";

import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LazyDisclosurePanel } from "./lazy-disclosure-panel";

describe("LazyDisclosurePanel", () => {
  it("keeps persistent panelId in DOM and renders LiveStatusRegion fallback while suspended", async () => {
    let resolveChild!: (mod: { default: () => ReactElement }) => void;
    const DeferredChild = lazy(
      () =>
        new Promise<{ default: () => ReactElement }>((resolve) => {
          resolveChild = resolve;
        })
    );

    render(
      <LazyDisclosurePanel
        panelId="test-panel-id"
        loadingMessage="Loading panel..."
      >
        <DeferredChild />
      </LazyDisclosurePanel>
    );

    const container = document.getElementById("test-panel-id");
    expect(container).toBeInTheDocument();
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Loading panel...");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(container).toContainElement(status);

    resolveChild({ default: () => <div>Loaded content</div> });

    await waitFor(() => {
      expect(screen.getByText("Loaded content")).toBeInTheDocument();
    });
    expect(document.getElementById("test-panel-id")).toBe(container);
    expect(document.querySelectorAll("#test-panel-id")).toHaveLength(1);
  });
});
