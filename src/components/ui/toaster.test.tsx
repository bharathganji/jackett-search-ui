import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LiveAnnouncerProvider } from "@/components/LiveAnnouncer";
import { clearToasts, toast } from "@/lib/toast";

import { Toaster } from "./toaster";

describe("Toaster & toast store", () => {
  afterEach(() => {
    clearToasts();
    vi.useRealTimers();
  });

  it("renders visual-only toasts without duplicate live roles and delegates announcements to LiveAnnouncerProvider", async () => {
    const user = userEvent.setup();
    render(
      <LiveAnnouncerProvider>
        <Toaster />
      </LiveAnnouncerProvider>
    );

    act(() => {
      toast.success("Magnet link copied!");
    });

    // Single centralized status & alert live regions come from LiveAnnouncerProvider
    const statusRegions = screen.getAllByRole("status");
    const alertRegions = screen.getAllByRole("alert");
    expect(statusRegions).toHaveLength(1);
    expect(alertRegions).toHaveLength(1);

    await waitFor(() => {
      expect(statusRegions[0]).toHaveTextContent("Magnet link copied!");
    });

    act(() => {
      toast.error("Copy failed");
    });

    await waitFor(() => {
      expect(alertRegions[0]).toHaveTextContent("Copy failed");
    });

    // Visual toast items render text and dismiss buttons
    expect(screen.getAllByText("Magnet link copied!").length).toBeGreaterThan(
      0
    );
    expect(screen.getAllByText("Copy failed").length).toBeGreaterThan(0);

    const dismissButtons = screen.getAllByRole("button", {
      name: /dismiss notification/i,
    });
    expect(dismissButtons).toHaveLength(2);
    await user.click(dismissButtons[0]!);

    expect(
      screen.getAllByRole("button", { name: /dismiss notification/i })
    ).toHaveLength(1);
  });

  it("auto-dismisses toasts after their duration expires", () => {
    vi.useFakeTimers();
    render(<Toaster />);

    act(() => {
      toast.info("Temporary notice", 1000);
    });

    expect(screen.getByText("Temporary notice")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.queryByText("Temporary notice")).not.toBeInTheDocument();
  });
});
