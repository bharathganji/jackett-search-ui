import { createRef } from "react";

import { render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { SearchFormHandle } from "@/components/SearchForm";
import type { SearchSyncStateSnapshot } from "@/hooks/useSearchUrlSync";
import { parseUrlSearchState } from "@/hooks/useUrlSearchState";
import { DEFAULT_INDEXER_SELECTION } from "@/lib/indexerSelectionSanitizer";
import {
  DEFAULT_FACET_FILTERS,
  DEFAULT_QUALITY_PRESET,
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
} from "@/types/search";

import {
  SearchPipelineController,
  type SearchPipelineHandle,
} from "./SearchPipelineController";

describe("SearchPipelineController", () => {
  it("registers imperative search pipeline actions and calls onReady", async () => {
    const initialUrlState = parseUrlSearchState("");
    const actionsRef = createRef<SearchPipelineHandle | null>();
    const searchFormRef = createRef<SearchFormHandle | null>();
    const initialMountRanRef = { current: false };
    const stateRef = {
      current: {
        activeSearchQuery: "",
        searchMode: "search" as const,
        indexerSelection: DEFAULT_INDEXER_SELECTION,
        selectedCategories: [],
        selectedIndexerFilters: [],
        filterInput: "",
        sortField: "BestMatch" as const,
        sortDirection: "desc" as const,
        qualityPreset: DEFAULT_QUALITY_PRESET,
        structuredParams: DEFAULT_STRUCTURED_SEARCH_PARAMS,
        facetFilters: DEFAULT_FACET_FILTERS,
      } satisfies SearchSyncStateSnapshot,
    };
    const onReady = vi.fn();
    const onStatusSummaryChange = vi.fn();

    render(
      <SearchPipelineController
        initialUrlState={initialUrlState}
        stateRef={stateRef}
        initialMountRanRef={initialMountRanRef}
        searchFormRef={searchFormRef}
        actionsRef={actionsRef}
        onReady={onReady}
        onStatusSummaryChange={onStatusSummaryChange}
        results={[]}
        setResults={vi.fn()}
        loading={false}
        setLoading={vi.fn()}
        error={null}
        setError={vi.fn()}
        setInfo={vi.fn()}
        hasSearched={false}
        setHasSearched={vi.fn()}
        indexers={[]}
        indexersLoaded={true}
        indexerSelection={DEFAULT_INDEXER_SELECTION}
        persistedIndexerSelection={DEFAULT_INDEXER_SELECTION}
        setIndexerSelection={vi.fn()}
        setPersistedIndexerSelection={vi.fn()}
        setUrlIndexerOverride={vi.fn()}
        activeSearchQuery=""
        setActiveSearchQuery={vi.fn()}
        searchMode="search"
        setSearchMode={vi.fn()}
        selectedCategories={[]}
        setSelectedCategories={vi.fn()}
        selectedIndexerFilters={[]}
        setSelectedIndexerFilters={vi.fn()}
        filterInput=""
        setFilterInputState={vi.fn()}
        sortField="BestMatch"
        setSortFieldState={vi.fn()}
        sortDirection="desc"
        setSortDirectionState={vi.fn()}
        qualityPreset={DEFAULT_QUALITY_PRESET}
        setQualityPresetState={vi.fn()}
        structuredParams={DEFAULT_STRUCTURED_SEARCH_PARAMS}
        setStructuredParamsState={vi.fn()}
        facetFilters={DEFAULT_FACET_FILTERS}
        setFacetFiltersState={vi.fn()}
        addToRecentSearches={vi.fn()}
        savedSearches={[]}
        saveSearch={vi.fn(() => null)}
        deleteSavedSearch={vi.fn()}
        recordSavedSearchRun={vi.fn()}
        onSaveRecentSearch={vi.fn()}
        onOpenStudioFallback={vi.fn()}
        downloadsSnapshot={null}
        studioSnapshot={null}
      />
    );

    await waitFor(() => {
      expect(onReady).toHaveBeenCalled();
    });
    expect(actionsRef.current).not.toBeNull();
    expect(typeof actionsRef.current?.submitQuery).toBe("function");
    expect(typeof actionsRef.current?.browseLatest).toBe("function");
    expect(typeof actionsRef.current?.buildUrlState).toBe("function");
  });
});
