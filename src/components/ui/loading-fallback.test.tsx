import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LiveAnnouncerProvider } from "@/components/LiveAnnouncer";
import { useAnnouncer } from "@/hooks/useAnnouncer";

import { LoadingFallback } from "./loading-fallback";

describe("LoadingFallback", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders a non-live aria-busy container and announces via LiveAnnouncer", () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0);
      return 1;
    });

    render(
      <LiveAnnouncerProvider>
        <LoadingFallback message="Loading panel..." />
      </LiveAnnouncerProvider>
    );

    const fallback = screen.getByText("Loading panel...", {
      selector: "[aria-busy='true']",
    });
    expect(fallback).toHaveAttribute("aria-busy", "true");
    expect(fallback).not.toHaveAttribute("role", "status");
    expect(fallback).not.toHaveAttribute("aria-live");

    expect(screen.getByRole("status")).toHaveTextContent("Loading panel...");
  });

  it("cancels its own pending announcement on fast unmount without clobbering unrelated announcements", () => {
    const callbacks = new Map<number, FrameRequestCallback>();
    let nextId = 1;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      const id = nextId++;
      callbacks.set(id, cb);
      return id;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
      callbacks.delete(id);
    });

    function AnnounceTrigger({ text }: { text: string }) {
      const { announcePolite } = useAnnouncer();
      return (
        <button type="button" onClick={() => announcePolite(text)}>
          Announce
        </button>
      );
    }

    const { rerender } = render(
      <LiveAnnouncerProvider>
        <LoadingFallback message="Fast loading..." />
        <AnnounceTrigger text="Unrelated message" />
      </LiveAnnouncerProvider>
    );

    // Unmount before RAF fires -> cancels pending announcement
    rerender(
      <LiveAnnouncerProvider>
        <AnnounceTrigger text="Unrelated message" />
      </LiveAnnouncerProvider>
    );

    act(() => {
      for (const cb of Array.from(callbacks.values())) cb(0);
    });
    expect(screen.getByRole("status")).toHaveTextContent("");

    // Mount, then emit unrelated announcement, then unmount fallback -> unrelated stays intact
    rerender(
      <LiveAnnouncerProvider>
        <LoadingFallback message="Second loading..." />
        <AnnounceTrigger text="Unrelated message" />
      </LiveAnnouncerProvider>
    );
    act(() => {
      screen.getByRole("button", { name: "Announce" }).click();
    });
    rerender(
      <LiveAnnouncerProvider>
        <AnnounceTrigger text="Unrelated message" />
      </LiveAnnouncerProvider>
    );
    act(() => {
      for (const cb of Array.from(callbacks.values())) cb(0);
    });
    expect(screen.getByRole("status")).toHaveTextContent("Unrelated message");
  });

  it("skips LiveAnnouncer announcement when announce={false}", () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0);
      return 1;
    });

    render(
      <LiveAnnouncerProvider>
        <LoadingFallback message="Silent loading..." announce={false} />
      </LiveAnnouncerProvider>
    );

    expect(screen.getByText("Silent loading...")).toHaveAttribute(
      "aria-busy",
      "true"
    );
    expect(screen.getByRole("status")).toHaveTextContent("");
  });
});
