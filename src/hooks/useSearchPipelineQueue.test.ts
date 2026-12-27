import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { SearchPipelineHandle } from "@/components/lazy/SearchPipelineController";
import type { SearchSyncStateSnapshot } from "@/hooks/useSearchUrlSync";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";

import { useSearchPipelineQueue } from "./useSearchPipelineQueue";

function makeSnapshot(): SearchSyncStateSnapshot {
  return {
    activeSearchQuery: "ubuntu",
    searchMode: "search",
    indexerSelection: { searchMode: "all", selectedIndexers: [] },
    selectedCategories: [2000],
    selectedIndexerFilters: [],
    filterInput: "",
    sortField: "Seeders",
    sortDirection: "desc",
    qualityPreset: DEFAULT_QUALITY_PRESET,
    structuredParams: DEFAULT_STRUCTURED_SEARCH_PARAMS,
    facetFilters: DEFAULT_FACET_FILTERS,
  };
}

describe("useSearchPipelineQueue", () => {
  it("queues actions while pipeline is unmounted and flushes them on ready", () => {
    const mountSavedAndProfiles = vi.fn();
    const setLoading = vi.fn();
    const setSelectedCategories = vi.fn();
    const setQualityPresetState = vi.fn();
    const notifyInfo = vi.fn();
    const stateRef = { current: makeSnapshot() };

    const { result } = renderHook(() =>
      useSearchPipelineQueue({
        hasInitialUrlSearch: false,
        stateRef,
        mountSavedAndProfiles,
        setLoading,
        setSelectedCategories,
        setQualityPresetState,
        notifyInfo,
      })
    );

    expect(result.current.searchPipelineMounted).toBe(false);
    expect(result.current.buildCurrentUrlState().q).toBe("ubuntu");

    act(() => {
      result.current.handleSubmitQuery("dune");
    });

    expect(result.current.searchPipelineMounted).toBe(true);
    expect(mountSavedAndProfiles).toHaveBeenCalledTimes(1);
    expect(setLoading).toHaveBeenCalledWith(true);

    const submitQuery = vi.fn();
    result.current.pipelineActionsRef.current = {
      submitQuery,
    } as unknown as SearchPipelineHandle;

    act(() => {
      result.current.handlePipelineReady();
    });
    expect(submitQuery).toHaveBeenCalledWith("dune");
  });

  it("cancels queued actions and notifies user when pipeline is not mounted", () => {
    const setLoading = vi.fn();
    const notifyInfo = vi.fn();
    const { result } = renderHook(() =>
      useSearchPipelineQueue({
        hasInitialUrlSearch: false,
        stateRef: { current: makeSnapshot() },
        mountSavedAndProfiles: vi.fn(),
        setLoading,
        setSelectedCategories: vi.fn(),
        setQualityPresetState: vi.fn(),
        notifyInfo,
      })
    );

    act(() => {
      result.current.handleSubmitQuery("matrix");
      result.current.handleCancelSearch();
    });

    expect(setLoading).toHaveBeenLastCalledWith(false);
    expect(notifyInfo).toHaveBeenCalledWith("Search cancelled by user");
  });
});
