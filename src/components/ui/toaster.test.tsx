import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { KeyboardShortcutsModal } from "@/components/KeyboardShortcutsModal";
import { LiveAnnouncerProvider } from "@/components/LiveAnnouncer";
import {
  TOAST_AUTO_DISMISS_DISABLED_STORAGE_KEY,
  clearToasts,
  setToastAutoDismissDisabled,
  toast,
} from "@/lib/toast";

import { Toaster } from "./toaster";

describe("Toaster & toast store", () => {
  afterEach(() => {
    clearToasts();
    setToastAutoDismissDisabled(false);
    window.localStorage.removeItem(TOAST_AUTO_DISMISS_DISABLED_STORAGE_KEY);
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

  it("auto-dismisses timed info toasts after their duration expires", () => {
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

  it("keeps error toasts persistent past 3500ms and 60000ms until manually dismissed", () => {
    vi.useFakeTimers();
    render(<Toaster />);

    act(() => {
      toast.error("Copy failed");
    });

    act(() => {
      vi.advanceTimersByTime(65000);
    });

    expect(screen.getByText("Copy failed")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /dismiss notification/i })
    );
    expect(screen.queryByText("Copy failed")).not.toBeInTheDocument();
  });

  it("pauses timed toast on hover or keyboard focus and resumes with remaining duration", () => {
    vi.useFakeTimers();
    render(<Toaster />);

    act(() => {
      toast.success("Queued item", 2000);
    });

    const toastEl = screen.getByText("Queued item").closest("div")!;

    // Advance 1000ms, then hover
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    fireEvent.mouseEnter(toastEl);

    // Should not dismiss while hovered
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByText("Queued item")).toBeInTheDocument();

    // Focus inside while hovered, then mouse leave -> still focused, stays open
    const dismissBtn = screen.getByRole("button", {
      name: /dismiss notification/i,
    });
    fireEvent.focus(dismissBtn);
    fireEvent.mouseLeave(toastEl);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByText("Queued item")).toBeInTheDocument();

    // Blur outside -> resumes with ~1000ms remaining
    fireEvent.blur(dismissBtn, { relatedTarget: document.body });

    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(screen.getByText("Queued item")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByText("Queued item")).not.toBeInTheDocument();
  });

  it("restores focus to adjacent toast or last outside control when dismissing a focused toast", () => {
    render(
      <div>
        <button type="button">Outside trigger</button>
        <Toaster />
      </div>
    );

    const outsideBtn = screen.getByRole("button", { name: "Outside trigger" });
    outsideBtn.focus();
    expect(document.activeElement).toBe(outsideBtn);

    act(() => {
      toast.error("First error");
      toast.error("Second error");
    });

    const dismissBtns = screen.getAllByRole("button", {
      name: /dismiss notification/i,
    });
    dismissBtns[0]!.focus();
    expect(document.activeElement).toBe(dismissBtns[0]);

    fireEvent.click(dismissBtns[0]!);
    const remainingDismiss = screen.getByRole("button", {
      name: /dismiss notification/i,
    });
    expect(document.activeElement).toBe(remainingDismiss);

    fireEvent.click(remainingDismiss);
    expect(document.activeElement).toBe(outsideBtn);
  });

  it("evicts timed non-error toasts before persistent error toasts when MAX_TOASTS is reached", () => {
    render(<Toaster />);

    act(() => {
      toast.error("Persistent error");
      toast.info("Info 1");
      toast.info("Info 2");
      toast.info("Info 3");
      toast.info("Info 4");
    });

    expect(screen.getByText("Persistent error")).toBeInTheDocument();
    expect(screen.queryByText("Info 1")).not.toBeInTheDocument();
    expect(screen.getByText("Info 4")).toBeInTheDocument();
  });

  it("persists auto-dismiss toggle from KeyboardShortcutsModal and prevents new timed toasts from dismissing", async () => {
    const user = userEvent.setup();
    render(
      <LiveAnnouncerProvider>
        <KeyboardShortcutsModal
          open
          onClose={vi.fn()}
          singleKeyShortcutsEnabled
          onToggleSingleKeyShortcuts={vi.fn()}
        />
        <Toaster />
      </LiveAnnouncerProvider>
    );

    const autoDismissSwitch = screen.getByRole("switch", {
      name: /auto-dismiss notifications/i,
    });
    expect(autoDismissSwitch).toHaveAttribute("aria-checked", "true");

    await user.click(autoDismissSwitch);
    expect(autoDismissSwitch).toHaveAttribute("aria-checked", "false");
    expect(
      window.localStorage.getItem(TOAST_AUTO_DISMISS_DISABLED_STORAGE_KEY)
    ).toBe("true");

    const statusRegion = screen.getByRole("status", { hidden: true });
    await waitFor(() => {
      expect(statusRegion).toHaveTextContent(
        "Auto-dismiss notifications disabled"
      );
    });

    vi.useFakeTimers();
    act(() => {
      toast.success("Stays open");
    });
    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(screen.getAllByText("Stays open").length).toBeGreaterThan(0);
  });
});
