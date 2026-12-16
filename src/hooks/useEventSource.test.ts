import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useEventSource } from "./useEventSource";

describe("useEventSource", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("maintains stable callback identities across re-renders", () => {
    const { result, rerender } = renderHook(() => useEventSource());

    const firstClose = result.current.closeEventSource;
    const firstSetTimeout = result.current.setTimeoutId;
    const firstClearTimeout = result.current.clearTimeoutId;
    const firstCleanup = result.current.cleanupEventSource;

    rerender();

    expect(result.current.closeEventSource).toBe(firstClose);
    expect(result.current.setTimeoutId).toBe(firstSetTimeout);
    expect(result.current.clearTimeoutId).toBe(firstClearTimeout);
    expect(result.current.cleanupEventSource).toBe(firstCleanup);
  });

  it("closes EventSource and clears timeout on cleanupEventSource", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useEventSource());

    const closeSpy = vi.fn();
    const timeoutCallback = vi.fn();

    act(() => {
      result.current.eventSourceRef.current = {
        close: closeSpy,
      } as unknown as EventSource;
      result.current.setTimeoutId(setTimeout(timeoutCallback, 1000));
    });

    act(() => {
      result.current.cleanupEventSource();
    });

    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(result.current.eventSourceRef.current).toBeNull();

    vi.advanceTimersByTime(2000);
    expect(timeoutCallback).not.toHaveBeenCalled();
  });
});
