import { createRef } from "react";

import { act, render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { JackettResultsPanelProps } from "@/components/JackettResultsPanel";
import type { SearchFormHandle } from "@/components/SearchForm";
import type { DownloadQueueSnapshot } from "@/components/lazy/DownloadsSubsystemController";
import {
  DownloadsProvider,
  useDownloadsActions,
} from "@/contexts/DownloadsContext";
import type { SearchSyncStateSnapshot } from "@/hooks/useSearchUrlSync";
import { parseUrlSearchState } from "@/hooks/useUrlSearchState";
import type { DownloadTorrentItem } from "@/lib/api";
import { computeLiveStatusBadge } from "@/lib/downloadStatus";
import { DEFAULT_INDEXER_SELECTION } from "@/lib/indexerSelectionSanitizer";
import {
  DEFAULT_FACET_FILTERS,
  DEFAULT_QUALITY_PRESET,
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  type JackettSearchResult,
} from "@/types/search";

import {
  SearchPipelineController,
  type SearchPipelineHandle,
} from "./SearchPipelineController";

const resultsPanelRenderSpy = vi.fn();

vi.mock("@/components/JackettResultsPanel", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    JackettResultsPanel: (props: JackettResultsPanelProps) => {
      resultsPanelRenderSpy(props.liveQueueTorrents);
      return <div data-testid="mock-results-panel" />;
    },
  };
});

function makeBaseProps() {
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
  return {
    initialUrlState,
    stateRef,
    initialMountRanRef,
    searchFormRef,
    actionsRef,
    onReady: vi.fn(),
    onStatusSummaryChange: vi.fn(),
    results: [] as JackettSearchResult[],
    setResults: vi.fn(),
    loading: false,
    setLoading: vi.fn(),
    error: null,
    setError: vi.fn(),
    setInfo: vi.fn(),
    hasSearched: false,
    setHasSearched: vi.fn(),
    indexers: [],
    indexersLoaded: true,
    indexerSelection: DEFAULT_INDEXER_SELECTION,
    persistedIndexerSelection: DEFAULT_INDEXER_SELECTION,
    setIndexerSelection: vi.fn(),
    setPersistedIndexerSelection: vi.fn(),
    setUrlIndexerOverride: vi.fn(),
    activeSearchQuery: "",
    setActiveSearchQuery: vi.fn(),
    searchMode: "search" as const,
    setSearchMode: vi.fn(),
    selectedCategories: [],
    setSelectedCategories: vi.fn(),
    selectedIndexerFilters: [],
    setSelectedIndexerFilters: vi.fn(),
    filterInput: "",
    setFilterInputState: vi.fn(),
    sortField: "BestMatch" as const,
    setSortFieldState: vi.fn(),
    sortDirection: "desc" as const,
    setSortDirectionState: vi.fn(),
    qualityPreset: DEFAULT_QUALITY_PRESET,
    setQualityPresetState: vi.fn(),
    structuredParams: DEFAULT_STRUCTURED_SEARCH_PARAMS,
    setStructuredParamsState: vi.fn(),
    facetFilters: DEFAULT_FACET_FILTERS,
    setFacetFiltersState: vi.fn(),
    addToRecentSearches: vi.fn(),
    savedSearches: [],
    saveSearch: vi.fn(() => null),
    deleteSavedSearch: vi.fn(),
    recordSavedSearchRun: vi.fn(),
    onSaveRecentSearch: vi.fn(),
  };
}

function makeQueueSnapshot(
  torrents: DownloadTorrentItem[],
  downloadSpeed: number
): DownloadQueueSnapshot {
  const liveBadgeByHash = new Map(
    torrents.map((t) => [t.info_hash.toLowerCase(), computeLiveStatusBadge(t)])
  );
  return {
    torrents,
    telemetry: {
      downloadSpeed,
      uploadSpeed: 100,
      freeSpaceBytes: 500_000_000_000 - downloadSpeed,
      altSpeedEnabled: false,
    },
    altSpeedPending: false,
    loading: false,
    error: null,
    unreachable: false,
    downloadingCount: torrents.filter((t) => t.state === "downloading").length,
    totalCount: torrents.length,
    liveInfoHashes: new Set(torrents.map((t) => t.info_hash.toLowerCase())),
    liveStatusByHash: new Map(
      torrents.map((t) => [t.info_hash.toLowerCase(), t])
    ),
    liveBadgeByHash,
    actionPendingHashes: new Set<string>(),
    refresh: vi.fn(async () => {}),
    performAction: vi.fn(async () => true),
    performBulkAction: vi.fn(async () => true),
    updateMetadata: vi.fn(async () => true),
    toggleAltSpeed: vi.fn(async () => true),
  };
}

describe("SearchPipelineController", () => {
  it("registers imperative search pipeline actions and calls onReady", async () => {
    const props = makeBaseProps();

    render(<SearchPipelineController {...props} />);

    await waitFor(() => {
      expect(props.onReady).toHaveBeenCalled();
    });
    expect(props.actionsRef.current).not.toBeNull();
    expect(typeof props.actionsRef.current?.submitQuery).toBe("function");
    expect(typeof props.actionsRef.current?.browseLatest).toBe("function");
    expect(typeof props.actionsRef.current?.buildUrlState).toBe("function");
  });

  it("does not re-render SearchPipelineController or results panel on transfer/progress/state/freeSpace ticks, but propagates membership changes", async () => {
    resultsPanelRenderSpy.mockClear();
    const props = makeBaseProps();
    let actionsRef: ReturnType<typeof useDownloadsActions> = null;

    function Publisher() {
      actionsRef = useDownloadsActions();
      return null;
    }

    render(
      <DownloadsProvider initialMounted={true}>
        <Publisher />
        <SearchPipelineController {...props} />
      </DownloadsProvider>
    );

    await waitFor(() => {
      expect(props.onReady).toHaveBeenCalled();
    });

    const torrent1: DownloadTorrentItem = {
      info_hash: "aaa111",
      name: "Severance.S01E01.1080p",
      state: "downloading",
      progress: 0.25,
      size: 1_500_000_000,
      download_speed: 1_000_000,
      upload_speed: 10_000,
      eta: 300,
      category: "tv",
      tags: [],
      save_path: "/downloads/tv",
    };

    // Initial queue hydration with 1 torrent -> membership changes (0 -> 1)
    act(() => {
      actionsRef?.publishQueueSlice(makeQueueSnapshot([torrent1], 1_000_000));
      actionsRef?.publishFreeSpace(500_000_000_000);
    });
    const rendersAfterInitialQueue = resultsPanelRenderSpy.mock.calls.length;

    // Transfer/progress/state/freeSpace ticks with identical membership -> ZERO re-renders
    act(() => {
      actionsRef?.publishQueueSlice(
        makeQueueSnapshot(
          [
            {
              ...torrent1,
              progress: 0.75,
              download_speed: 3_500_000,
              eta: 45,
            },
          ],
          3_500_000
        )
      );
      actionsRef?.publishFreeSpace(498_000_000_000);
    });
    act(() => {
      actionsRef?.publishQueueSlice(
        makeQueueSnapshot(
          [
            {
              ...torrent1,
              state: "seeding",
              progress: 1,
              download_speed: 0,
              eta: null,
            },
          ],
          0
        )
      );
      actionsRef?.publishFreeSpace(497_000_000_000);
    });
    expect(resultsPanelRenderSpy.mock.calls.length).toBe(
      rendersAfterInitialQueue
    );

    // Real membership change (new torrent added) -> propagates updated list
    const torrent2: DownloadTorrentItem = {
      ...torrent1,
      info_hash: "bbb222",
      name: "Severance.S01E02.1080p",
    };
    act(() => {
      actionsRef?.publishQueueSlice(
        makeQueueSnapshot([torrent1, torrent2], 500_000)
      );
    });
    expect(resultsPanelRenderSpy.mock.calls.length).toBe(
      rendersAfterInitialQueue + 1
    );
    const latestPassedTorrents = resultsPanelRenderSpy.mock.calls[
      resultsPanelRenderSpy.mock.calls.length - 1
    ]?.[0] as readonly DownloadTorrentItem[];
    expect(latestPassedTorrents).toHaveLength(2);
  });
});
