import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";

import {
  type UseResultsPanelPropsOptions,
  useResultsPanelProps,
} from "./useResultsPanelProps";

function createOptions(): UseResultsPanelPropsOptions {
  return {
    loading: false,
    results: [],
    activeSearchQuery: "dune",
    showZeroResults: false,
    browseLabel: undefined,
    indexers: [],
    indexerStatuses: {},
    indexerSelection: { selectedIndexers: [], searchMode: "all" },
    selectedCategories: [],
    statusSummary: null,
    structuredParams: DEFAULT_STRUCTURED_SEARCH_PARAMS,
    handleRetryFailedIndexers: vi.fn(),
    selectedIndexerFilters: [],
    handleIndexerFilterToggle: vi.fn(),
    handleClearIndexerFilters: vi.fn(),
    filterInput: "",
    setFilterInput: vi.fn(),
    sortField: "Seeders",
    sortDirection: "desc",
    handleSortChange: vi.fn(),
    facetFilters: DEFAULT_FACET_FILTERS,
    setFacetFilters: vi.fn(),
    handlePivotMediaSearch: vi.fn(),
    qualityPreset: DEFAULT_QUALITY_PRESET,
    handleQualityPresetChange: vi.fn(),
    studioSnapshot: null,
    studioActions: null,
    clientsSlice: null,
    liveQueueTorrents: [],
    handleCopy: vi.fn(),
    handleBulkCopyMagnets: vi.fn(),
    handleExportMagnetsTxt: vi.fn(),
    handleCopySearchLink: vi.fn().mockResolvedValue(true),
    handleSaveSearch: vi.fn(),
    watchlist: {
      existingSavedCollections: [],
      hasSavedSearchBaseline: false,
      canMarkSavedSearchSeen: false,
      unseenKeys: new Set(),
      handleMarkSavedSearchSeen: vi.fn(),
    },
    suggestionClick: vi.fn(),
    browseLatest: vi.fn(),
    handleSearchAllIndexers: vi.fn(),
    handleClearSearch: vi.fn(),
    handleClearCategoryAndSearch: vi.fn(),
    handleRelaxStructured: vi.fn(),
    replayRecentSearch: vi.fn(),
    onSaveRecentSearch: vi.fn(),
    savedSearches: [],
    applySavedSearch: vi.fn(),
    deleteSavedSearch: vi.fn(),
  };
}

describe("useResultsPanelProps", () => {
  it("preserves domain group reference identity across identical rerenders", () => {
    const opts = createOptions();
    const { result, rerender } = renderHook(
      (props: UseResultsPanelPropsOptions) => useResultsPanelProps(props),
      { initialProps: opts }
    );

    const first = result.current;
    rerender({ ...opts });

    expect(result.current.search).toBe(first.search);
    expect(result.current.indexers).toBe(first.indexers);
    expect(result.current.indexerFilter).toBe(first.indexerFilter);
    expect(result.current.filterSort).toBe(first.filterSort);
    expect(result.current.qualityAndRules).toBe(first.qualityAndRules);
    expect(result.current.savedAndExport).toBe(first.savedAndExport);
    expect(result.current.downloads).toBe(first.downloads);
    expect(result.current.emptyAndSuggestions).toBe(first.emptyAndSuggestions);
  });
});
