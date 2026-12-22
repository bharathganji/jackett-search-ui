import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useIncognitoMode } from "./useIncognitoMode";

describe("useIncognitoMode", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
    localStorage.clear();
    sessionStorage.clear();
  });

  it("starts off, never persists to localStorage or sessionStorage, and strips URL params on enter", () => {
    window.history.replaceState({}, "", "/?q=ubuntu&sort=Size#top");
    const addToRecentSearches = vi.fn();
    const onClearCache = vi.fn();
    const onResetSearchState = vi.fn();
    const announcePolite = vi.fn();
    const setLocalSpy = vi.spyOn(Storage.prototype, "setItem");

    const { result } = renderHook(() =>
      useIncognitoMode({
        addToRecentSearches,
        onClearCache,
        onResetSearchState,
        announcePolite,
      })
    );

    expect(result.current.isIncognito).toBe(false);

    // Normal mode forwards recent searches
    act(() => {
      result.current.addToRecentSearches("ubuntu");
    });
    expect(addToRecentSearches).toHaveBeenCalledWith("ubuntu", undefined);

    // Enter Incognito mode
    act(() => {
      result.current.toggleIncognito();
    });

    expect(result.current.isIncognito).toBe(true);
    expect(onClearCache).toHaveBeenCalledTimes(1);
    expect(onResetSearchState).not.toHaveBeenCalled();
    expect(window.location.search).toBe("");
    expect(window.location.hash).toBe("#top");
    expect(announcePolite).toHaveBeenCalledWith(
      expect.stringContaining("Incognito mode enabled")
    );
    expect(setLocalSpy).not.toHaveBeenCalled();

    // Recent searches are suppressed while active
    addToRecentSearches.mockClear();
    act(() => {
      result.current.addToRecentSearches("secret query", {
        categories: [2000],
      });
    });
    expect(addToRecentSearches).not.toHaveBeenCalled();
  });

  it("clears cache, resets search state, strips URL params, and restores focus on exit", () => {
    const addToRecentSearches = vi.fn();
    const onClearCache = vi.fn();
    const onResetSearchState = vi.fn();
    const announcePolite = vi.fn();
    const onFallbackFocus = vi.fn();

    const { result } = renderHook(() =>
      useIncognitoMode({
        addToRecentSearches,
        onClearCache,
        onResetSearchState,
        announcePolite,
        onFallbackFocus,
      })
    );

    // Calling exitIncognito when already off is a no-op
    act(() => {
      result.current.exitIncognito({ restoreToggleFocus: true });
    });
    expect(onResetSearchState).not.toHaveBeenCalled();

    act(() => {
      result.current.toggleIncognito();
    });

    // Simulate stray query parameter before exit
    window.history.replaceState({}, "", "/?q=stray");

    const btn = document.createElement("button");
    document.body.appendChild(btn);
    result.current.incognitoButtonRef.current = btn;

    act(() => {
      result.current.exitIncognito({ restoreToggleFocus: true });
    });

    expect(result.current.isIncognito).toBe(false);
    expect(onClearCache).toHaveBeenCalledTimes(2);
    expect(onResetSearchState).toHaveBeenCalledTimes(1);
    expect(window.location.search).toBe("");
    expect(document.activeElement).toBe(btn);
    expect(announcePolite).toHaveBeenLastCalledWith(
      expect.stringContaining("Incognito mode disabled")
    );

    // Clean up DOM node and test fallback focus when button ref is null
    btn.remove();
    result.current.incognitoButtonRef.current = null;
    act(() => {
      result.current.toggleIncognito();
    });
    act(() => {
      result.current.exitIncognito({ restoreToggleFocus: true });
    });
    expect(onFallbackFocus).toHaveBeenCalledTimes(1);
  });
});
