import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_INDEXER_SELECTION } from "@/lib/indexerSelectionSanitizer";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";
import type { JackettSearchResult } from "@/types/search";

import {
  JackettResultsPanel,
  type JackettResultsPanelProps,
} from "./JackettResultsPanel";

vi.mock("./jackettLazyChunks", () => ({
  IndexerChips: () => <div data-testid="indexer-chips">IndexerChips</div>,
  ResultsTable: ({ results }: { results: JackettSearchResult[] }) => (
    <div data-testid="results-table">Results: {results.length}</div>
  ),
  ZeroResultsState: ({ query }: { query: string }) => (
    <div data-testid="zero-results">Zero results for {query}</div>
  ),
  SearchSuggestions: () => (
    <div data-testid="search-suggestions">SearchSuggestions</div>
  ),
}));

function makeBaseProps(
  overrides: {
    search?: Partial<JackettResultsPanelProps["search"]>;
    indexers?: Partial<JackettResultsPanelProps["indexers"]>;
  } = {}
): JackettResultsPanelProps {
  return {
    search: {
      loading: false,
      results: [],
      activeSearchQuery: "dune",
      showZeroResults: false,
      browseLabel: undefined,
      ...overrides.search,
    },
    indexers: {
      indexers: [],
      indexerStatuses: {},
      indexerSelection: DEFAULT_INDEXER_SELECTION,
      selectedCategories: [],
      statusSummary: null,
      structuredParams: DEFAULT_STRUCTURED_SEARCH_PARAMS,
      onRetryFailedIndexers: vi.fn(),
      ...overrides.indexers,
    },
    indexerFilter: {
      selectedIndexerFilters: [],
      onToggleIndexerFilter: vi.fn(),
      onClearIndexerFilters: vi.fn(),
    },
    filterSort: {
      filterInput: "",
      onFilterInputChange: vi.fn(),
      sortField: "BestMatch",
      sortDirection: "desc",
      onSortChange: vi.fn(),
      facetFilters: DEFAULT_FACET_FILTERS,
      onFacetFiltersChange: vi.fn(),
      onPivotMediaSearch: vi.fn(),
    },
    qualityAndRules: {
      qualityPreset: DEFAULT_QUALITY_PRESET,
      onQualityPresetChange: vi.fn(),
      qualityProfiles: [],
      customQualityProfiles: [],
      onOpenStudio: vi.fn(),
      releaseRules: { blockedGroups: [], blockedKeywords: [] },
      bypassReleaseRules: false,
      onToggleBypassReleaseRules: vi.fn(),
      onBlockReleaseGroup: vi.fn(),
      hiddenKeys: new Set(),
      onHideResult: vi.fn(),
      onHideMany: vi.fn(),
    },
    savedAndExport: {
      savedKeys: new Set(),
      onToggleSave: vi.fn(),
      onSaveMany: vi.fn(() => 0),
      onBulkCopyMagnets: vi.fn(),
      onExportMagnetsTxt: vi.fn(),
      onCopySearchLink: vi.fn(async () => true),
      onSaveSearch: vi.fn(),
      existingSavedCollections: [],
      hasSavedSearchBaseline: false,
      onMarkSavedSearchSeen: vi.fn(),
    },
    downloads: {
      sendingKeys: new Set(),
      sentKeys: new Set(),
      liveBadgeByHash: new Map(),
      batchSending: false,
    },
    onCopy: vi.fn(),
    emptyAndSuggestions: {
      onSuggestionClick: vi.fn(),
      onBrowseLatest: vi.fn(),
      onSearchAllIndexers: vi.fn(),
      onClearSearch: vi.fn(),
      onClearCategoryAndSearch: vi.fn(),
      onRelaxStructured: vi.fn(),
      onReplayRecentSearch: vi.fn(),
      onSaveRecentSearch: vi.fn(),
      savedSearches: [],
      onApplySavedSearch: vi.fn(),
      onDeleteSavedSearch: vi.fn(),
    },
  };
}

describe("JackettResultsPanel", () => {
  it("renders SearchSuggestions when idle with no results", async () => {
    render(<JackettResultsPanel {...makeBaseProps()} />);
    await waitFor(() => {
      expect(screen.getByTestId("search-suggestions")).toBeInTheDocument();
    });
  });

  it("renders ZeroResultsState when showZeroResults is true", async () => {
    render(
      <JackettResultsPanel
        {...makeBaseProps({
          search: { showZeroResults: true, activeSearchQuery: "none" },
        })}
      />
    );
    await waitFor(() => {
      expect(screen.getByTestId("zero-results")).toHaveTextContent(
        "Zero results for none"
      );
    });
  });

  it("renders IndexerChips and ResultsTable when results are present", async () => {
    const sampleResult: JackettSearchResult = {
      Title: "Ubuntu 24.04",
      IndexerId: "ubuntu",
      Link: "https://example.com/ubuntu.torrent",
      MagnetUri: "magnet:?xt=urn:btih:1234567890abcdef",
      InfoHash: "1234567890abcdef",
      Year: 2024,
      Details: "https://example.com/details",
      Size: 1024,
      Seeders: 100,
      Leechers: 5,
    };

    render(
      <JackettResultsPanel
        {...makeBaseProps({ search: { results: [sampleResult] } })}
      />
    );
    await waitFor(() => {
      expect(screen.getByTestId("indexer-chips")).toBeInTheDocument();
      expect(screen.getByTestId("results-table")).toHaveTextContent(
        "Results: 1"
      );
    });
  });
});
