import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  focusNextOrFallback,
  useFocusRestoration,
} from "./useFocusRestoration";

describe("useFocusRestoration & focusNextOrFallback", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("focuses the next connected element or falls back when list is empty", () => {
    const b1 = document.createElement("button");
    const b2 = document.createElement("button");
    const fallback = document.createElement("button");
    document.body.append(b1, b2, fallback);

    expect(focusNextOrFallback([b1, b2], 0, fallback)).toBe(true);
    expect(document.activeElement).toBe(b1);

    expect(focusNextOrFallback([b1, b2], 5, fallback)).toBe(true);
    expect(document.activeElement).toBe(b2);

    expect(focusNextOrFallback([], 0, fallback)).toBe(true);
    expect(document.activeElement).toBe(fallback);

    expect(focusNextOrFallback([], 0, [null, fallback])).toBe(true);
    expect(document.activeElement).toBe(fallback);
  });

  it("skips disconnected or inert elements", () => {
    const inertWrapper = document.createElement("div");
    inertWrapper.setAttribute("inert", "");
    const inertBtn = document.createElement("button");
    inertWrapper.appendChild(inertBtn);
    const liveBtn = document.createElement("button");
    document.body.append(inertWrapper, liveBtn);

    expect(focusNextOrFallback([inertBtn], 0, liveBtn)).toBe(true);
    expect(document.activeElement).toBe(liveBtn);
  });

  it("schedules focus on next animation frame and cancels on unmount", () => {
    const callbacks: FrameRequestCallback[] = [];
    let nextId = 1;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      callbacks.push(cb);
      return nextId++;
    });
    const cancelSpy = vi
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation(() => {});

    const target = document.createElement("button");
    document.body.appendChild(target);

    const { result, unmount } = renderHook(() => useFocusRestoration());

    act(() => {
      result.current.restoreFocus(target);
    });
    expect(document.activeElement).not.toBe(target);

    act(() => {
      callbacks.shift()?.(0);
    });
    expect(document.activeElement).toBe(target);

    // Schedule another and unmount before rAF fires -> must cancel
    act(() => {
      result.current.scheduleFocus(() => target);
    });
    unmount();
    expect(cancelSpy).toHaveBeenCalled();
  });
});
