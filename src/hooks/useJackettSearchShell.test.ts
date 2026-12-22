import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useJackettSearchShell } from "./useJackettSearchShell";

vi.mock("@/hooks/useIndexers", () => ({
  useIndexers: () => ({
    indexers: [],
    healthOverrides: {},
    loading: false,
    hasLoaded: true,
    error: null,
    refetch: vi.fn(),
    updateIndexerFromTest: vi.fn(),
  }),
}));

vi.mock("@/components/jackettLazyChunks", () => ({
  preloadResultsChunks: vi.fn(),
}));

describe("useJackettSearchShell", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
    localStorage.clear();
  });

  it("defers search pipeline mount on empty landing URL and queues actions until pipeline is ready", () => {
    const { result } = renderHook(() => useJackettSearchShell());

    expect(result.current.searchPipelineMounted).toBe(false);
    expect(result.current.loading).toBe(false);

    act(() => {
      result.current.handleSubmitQuery("ubuntu");
    });

    expect(result.current.searchPipelineMounted).toBe(true);
    expect(result.current.loading).toBe(true);

    const submitQuery = vi.fn();
    result.current.pipelineActionsRef.current = {
      submitQuery,
      browseLatest: vi.fn(),
      suggestionClick: vi.fn(),
      applySavedSearch: vi.fn(),
      replayRecentSearch: vi.fn(),
      clearAllSearch: vi.fn(),
      handleClearSearch: vi.fn(),
      cancelSearch: vi.fn(),
      handleCategoriesChange: vi.fn(),
      handleRetryFailedIndexers: vi.fn(),
      handleQualityPresetChange: vi.fn(),
      handleCopy: vi.fn(),
      handleBulkCopyMagnets: vi.fn(),
      handleExportMagnetsTxt: vi.fn(),
      buildUrlState: vi.fn(),
      clearCache: vi.fn(),
    };

    act(() => {
      result.current.handlePipelineReady();
    });

    expect(submitQuery).toHaveBeenCalledWith("ubuntu");
  });

  it("mounts search pipeline immediately when URL has an initial query", () => {
    window.history.replaceState({}, "", "/?q=debian");
    const { result } = renderHook(() => useJackettSearchShell());

    expect(result.current.searchPipelineMounted).toBe(true);
    expect(result.current.hasSearched).toBe(true);
    expect(result.current.activeSearchQuery).toBe("debian");
  });

  it("cancels queued pre-hydration searches before the pipeline finishes mounting", () => {
    const { result } = renderHook(() => useJackettSearchShell());

    act(() => {
      result.current.handleSubmitQuery("ubuntu");
    });

    expect(result.current.searchPipelineMounted).toBe(true);
    expect(result.current.loading).toBe(true);

    act(() => {
      result.current.handleCancelSearch();
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.info).toBe("Search cancelled by user");

    // Duplicate cancel when queue is already empty does not throw or re-notify
    act(() => {
      result.current.setInfo(null);
    });
    act(() => {
      result.current.handleCancelSearch();
    });
    expect(result.current.info).toBeNull();

    const submitQuery = vi.fn();
    result.current.pipelineActionsRef.current = {
      submitQuery,
      browseLatest: vi.fn(),
      suggestionClick: vi.fn(),
      applySavedSearch: vi.fn(),
      replayRecentSearch: vi.fn(),
      clearAllSearch: vi.fn(),
      handleClearSearch: vi.fn(),
      cancelSearch: vi.fn(),
      handleCategoriesChange: vi.fn(),
      handleRetryFailedIndexers: vi.fn(),
      handleQualityPresetChange: vi.fn(),
      handleCopy: vi.fn(),
      handleBulkCopyMagnets: vi.fn(),
      handleExportMagnetsTxt: vi.fn(),
      buildUrlState: vi.fn(),
      clearCache: vi.fn(),
    };

    act(() => {
      result.current.handlePipelineReady();
    });

    expect(submitQuery).not.toHaveBeenCalled();

    // Subsequent submit after pre-hydration cancel dispatches only the new query
    act(() => {
      result.current.handleSubmitQuery("fedora");
    });
    expect(submitQuery).toHaveBeenCalledTimes(1);
    expect(submitQuery).toHaveBeenCalledWith("fedora");
  });

  it("toggles Incognito mode via Alt+Shift+I, suppresses Recent Searches, strips URL, and cleans state on exit", () => {
    localStorage.setItem(
      "jackett-recent-searches",
      JSON.stringify(["existing-search"])
    );
    window.history.replaceState({}, "", "/?q=ubuntu&sort=Size");

    const { result } = renderHook(() => useJackettSearchShell());

    const clearCache = vi.fn();
    const clearAllSearch = vi.fn();
    result.current.pipelineActionsRef.current = {
      submitQuery: vi.fn(),
      browseLatest: vi.fn(),
      suggestionClick: vi.fn(),
      applySavedSearch: vi.fn(),
      replayRecentSearch: vi.fn(),
      clearAllSearch,
      handleClearSearch: vi.fn(),
      cancelSearch: vi.fn(),
      handleCategoriesChange: vi.fn(),
      handleRetryFailedIndexers: vi.fn(),
      handleQualityPresetChange: vi.fn(),
      handleCopy: vi.fn(),
      handleBulkCopyMagnets: vi.fn(),
      handleExportMagnetsTxt: vi.fn(),
      buildUrlState: vi.fn(),
      clearCache,
    };

    expect(result.current.isIncognito).toBe(false);

    // Toggle on via Alt+Shift+I
    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "I",
          altKey: true,
          shiftKey: true,
          bubbles: true,
        })
      );
    });

    expect(result.current.isIncognito).toBe(true);
    expect(clearCache).toHaveBeenCalledTimes(1);
    expect(window.location.search).toBe("");

    // Recent Searches writes are suppressed while Incognito is active
    act(() => {
      result.current.addToRecentSearches("private-query", {
        categories: [2000],
      });
    });
    expect(
      JSON.parse(localStorage.getItem("jackett-recent-searches") || "[]")
    ).toEqual(["existing-search"]);

    // Toggle off via Alt+Shift+I clears cache and search state cleanly
    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "I",
          altKey: true,
          shiftKey: true,
          bubbles: true,
        })
      );
    });

    expect(result.current.isIncognito).toBe(false);
    expect(clearCache).toHaveBeenCalledTimes(2);
    expect(clearAllSearch).toHaveBeenCalledWith({
      silent: true,
      urlMode: "replace",
      focusSearch: false,
    });
    expect(window.location.search).toBe("");
  });

  it("resets shell state cleanly on Incognito exit even before pipeline mounts", () => {
    const { result } = renderHook(() => useJackettSearchShell());

    act(() => {
      result.current.toggleIncognito();
      result.current.setActiveSearchQuery("draft");
      result.current.setError("some error");
      result.current.setInfo("some info");
      result.current.setSelectedCategories([2000]);
    });

    expect(result.current.isIncognito).toBe(true);
    expect(result.current.activeSearchQuery).toBe("draft");

    act(() => {
      result.current.exitIncognito();
    });

    expect(result.current.isIncognito).toBe(false);
    expect(result.current.activeSearchQuery).toBe("");
    expect(result.current.error).toBeNull();
    expect(result.current.info).toBeNull();
    expect(result.current.selectedCategories).toEqual([]);
    expect(result.current.hasSearched).toBe(false);
  });
});
