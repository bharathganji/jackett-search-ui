import { afterEach, describe, expect, it, vi } from "vitest";

import {
  TOAST_AUTO_DISMISS_DISABLED_STORAGE_KEY,
  clearToasts,
  getToastAutoDismissDisabled,
  getToastsSnapshot,
  pauseToast,
  resumeToast,
  setToastAutoDismissDisabled,
  toast,
} from "./toast";

describe("toast store", () => {
  afterEach(() => {
    clearToasts();
    setToastAutoDismissDisabled(false);
    window.localStorage.removeItem(TOAST_AUTO_DISMISS_DISABLED_STORAGE_KEY);
    vi.useRealTimers();
  });

  it("defaults error toasts to persistent (durationMs: 0) and allows positive overrides", () => {
    vi.useFakeTimers();
    toast.error("Persistent error");
    toast.error("Timed error", 500);

    vi.advanceTimersByTime(600);
    expect(getToastsSnapshot().map((t) => t.message)).toEqual([
      "Persistent error",
    ]);
  });

  it("pauses and resumes remaining time accurately", () => {
    vi.useFakeTimers();
    const id = toast.info("Pause me", 1000);

    vi.advanceTimersByTime(400);
    pauseToast(id);
    vi.advanceTimersByTime(5000);
    expect(getToastsSnapshot()).toHaveLength(1);

    resumeToast(id);
    vi.advanceTimersByTime(500);
    expect(getToastsSnapshot()).toHaveLength(1);

    vi.advanceTimersByTime(150);
    expect(getToastsSnapshot()).toHaveLength(0);
  });

  it("cancels active timers when auto-dismiss is disabled", () => {
    vi.useFakeTimers();
    toast.success("Active toast", 1000);
    setToastAutoDismissDisabled(true);
    expect(getToastAutoDismissDisabled()).toBe(true);

    vi.advanceTimersByTime(5000);
    expect(getToastsSnapshot()).toHaveLength(1);
  });
});
