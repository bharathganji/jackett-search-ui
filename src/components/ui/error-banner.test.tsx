import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ErrorBanner } from "./error-banner";

describe("ErrorBanner", () => {
  it("renders nothing when no message or children are provided", () => {
    const { container } = render(<ErrorBanner announceMode="inline-alert" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders inline-alert with role=alert and no polite override", () => {
    render(
      <ErrorBanner
        announceMode="inline-alert"
        message="Connection refused"
        action={<button type="button">Retry</button>}
      />
    );

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Connection refused");
    expect(alert).not.toHaveAttribute("aria-live", "polite");
    const retryButton = screen.getByRole("button", { name: "Retry" });
    expect(retryButton).toBeInTheDocument();
    expect(alert).not.toContainElement(retryButton);
  });

  it("supports stacked layout with title while keeping action outside alert region", () => {
    render(
      <ErrorBanner
        announceMode="inline-alert"
        layout="stacked"
        title="Unable to inspect torrent files"
        message="Tracker returned 502"
        action={<button type="button">Retry inspection</button>}
      />
    );

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Unable to inspect torrent files");
    expect(alert).toHaveTextContent("Tracker returned 502");
    expect(alert).not.toContainElement(
      screen.getByRole("button", { name: "Retry inspection" })
    );
  });

  it("renders inline-status with polite status attributes", () => {
    render(
      <ErrorBanner announceMode="inline-status" message="Retrying request..." />
    );

    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveAttribute("aria-atomic", "true");
    expect(status).toHaveTextContent("Retrying request...");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("renders visual-only without any live-region or alert role", () => {
    render(
      <ErrorBanner announceMode="visual-only" message="Download failed" />
    );

    expect(screen.getByText("Download failed")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
