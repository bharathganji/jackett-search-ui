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
});
