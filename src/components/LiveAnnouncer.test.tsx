import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { useAnnouncer } from "@/hooks/useAnnouncer";

import { LiveAnnouncerProvider } from "./LiveAnnouncer";
import { LoadingState } from "./LoadingState";
import { SkeletonLoader } from "./SkeletonLoader";

function AnnouncerHarness() {
  const { announcePolite, announceAssertive } = useAnnouncer();
  return (
    <div>
      <button
        type="button"
        onClick={() => announcePolite("Searching for ubuntu...")}
      >
        Polite
      </button>
      <button
        type="button"
        onClick={() => announceAssertive("Network connection failed")}
      >
        Assertive
      </button>
    </div>
  );
}

describe("LiveAnnouncerProvider and loading semantics", () => {
  it("mounts persistent polite and assertive live regions and announces messages", async () => {
    const rafSpy = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((cb) => {
        cb(0);
        return 1;
      });
    const user = userEvent.setup();

    render(
      <LiveAnnouncerProvider>
        <AnnouncerHarness />
      </LiveAnnouncerProvider>
    );

    const politeRegion = screen.getByRole("status");
    const assertiveRegion = screen.getByRole("alert");
    const announcerWrapper = politeRegion.closest("[data-live-announcer]");

    expect(announcerWrapper).toHaveClass(
      "fixed",
      "top-0",
      "left-0",
      "overflow-hidden",
      "pointer-events-none"
    );
    expect(politeRegion).toHaveAttribute("aria-live", "polite");
    expect(politeRegion).toHaveAttribute("aria-atomic", "true");
    expect(assertiveRegion).toHaveAttribute("aria-live", "assertive");
    expect(assertiveRegion).toHaveAttribute("aria-atomic", "true");

    await act(async () => {
      await user.click(screen.getByRole("button", { name: "Polite" }));
    });
    expect(politeRegion).toHaveTextContent("Searching for ubuntu...");

    await act(async () => {
      await user.click(screen.getByRole("button", { name: "Assertive" }));
    });
    expect(assertiveRegion).toHaveTextContent("Network connection failed");
    expect(politeRegion).toHaveTextContent("");

    rafSpy.mockRestore();
  });

  it("exposes non-live aria-busy semantics on LoadingState and SkeletonLoader and announces via LiveAnnouncer", () => {
    const rafSpy = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((cb) => {
        cb(0);
        return 1;
      });

    render(
      <LiveAnnouncerProvider>
        <LoadingState message="Loading indexers..." />
        <SkeletonLoader rows={2} />
      </LiveAnnouncerProvider>
    );

    const loadingStateEl = screen.getByLabelText("Loading indexers...");
    const skeletonEl = screen.getByLabelText("Loading search results");
    expect(loadingStateEl).toHaveAttribute("aria-busy", "true");
    expect(loadingStateEl).not.toHaveAttribute("role", "status");
    expect(skeletonEl).toHaveAttribute("aria-busy", "true");
    expect(skeletonEl).not.toHaveAttribute("role", "status");

    // LiveAnnouncer receives polite loading announcements without aria-busy
    const politeRegion = screen.getByRole("status");
    expect(politeRegion).not.toHaveAttribute("aria-busy");
    expect(politeRegion).toHaveTextContent("Loading search results...");

    rafSpy.mockRestore();
  });
});
