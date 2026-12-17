import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useSafeTimers } from "./useSafeTimers";

describe("useSafeTimers", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("fires scheduled callbacks after the specified delay and replaces duplicate keys", () => {
    vi.useFakeTimers();
    const first = vi.fn();
    const second = vi.fn();

    const { result } = renderHook(() => useSafeTimers());

    act(() => {
      result.current.schedule("copy", first, 1000);
      vi.advanceTimersByTime(500);
      result.current.schedule("copy", second, 1000);
    });

    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("clears individual timers via clear() and all timers via clearAll()", () => {
    vi.useFakeTimers();
    const cbA = vi.fn();
    const cbB = vi.fn();
    const cbC = vi.fn();

    const { result } = renderHook(() => useSafeTimers());

    act(() => {
      result.current.schedule("a", cbA, 500);
      result.current.schedule("b", cbB, 500);
      result.current.schedule("c", cbC, 500);
      result.current.clear("a");
    });

    act(() => {
      result.current.clearAll();
      vi.advanceTimersByTime(2000);
    });

    expect(cbA).not.toHaveBeenCalled();
    expect(cbB).not.toHaveBeenCalled();
    expect(cbC).not.toHaveBeenCalled();
  });

  it("cancels all pending timers automatically on unmount", () => {
    vi.useFakeTimers();
    const cb1 = vi.fn();
    const cb2 = vi.fn();

    const { result, unmount } = renderHook(() => useSafeTimers());

    act(() => {
      result.current.schedule("hash", cb1, 1500);
      result.current.schedule("magnet", cb2, 1500);
    });

    expect(vi.getTimerCount()).toBe(2);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(cb1).not.toHaveBeenCalled();
    expect(cb2).not.toHaveBeenCalled();
  });
});
