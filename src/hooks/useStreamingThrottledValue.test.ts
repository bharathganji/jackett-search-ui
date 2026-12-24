import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useStreamingThrottledValue } from "./useStreamingThrottledValue";

describe("useStreamingThrottledValue", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("passes updates through synchronously when not streaming", () => {
    const { result, rerender } = renderHook(
      ({ value, isStreaming }) =>
        useStreamingThrottledValue(value, isStreaming, 250),
      { initialProps: { value: 1, isStreaming: false } }
    );

    expect(result.current).toBe(1);
    rerender({ value: 2, isStreaming: false });
    expect(result.current).toBe(2);
  });

  it("throttles rapid updates while streaming and flushes immediately when streaming ends", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(
      ({ value, isStreaming }) =>
        useStreamingThrottledValue(value, isStreaming, 250),
      { initialProps: { value: 0, isStreaming: true } }
    );

    rerender({ value: 1, isStreaming: true });
    rerender({ value: 2, isStreaming: true });
    expect(result.current).toBe(0);

    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(result.current).toBe(2);

    rerender({ value: 3, isStreaming: true });
    expect(result.current).toBe(2);

    rerender({ value: 4, isStreaming: false });
    expect(result.current).toBe(4);
  });
});
