import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";

import { ResultsTableContentSection } from "./ResultsTableContentSection";

describe("ResultsTableContentSection", () => {
  it("renders EmptyFilterState when sortedResults is empty", async () => {
    render(
      <ResultsTableContentSection
        resultsCount={3}
        sortedResults={[]}
        searchQuery="dune"
        selectedIndexerFilterCount={0}
        activeFacetCount={0}
        qualityPreset={DEFAULT_QUALITY_PRESET}
        activeQualityProfile={undefined}
        activeRowIndex={null}
        onRowActivate={vi.fn()}
        filters={{
          filterInput: "nonexistent",
          setFilterInput: vi.fn(),
          deferredFilter: "nonexistent",
          isFiltering: false,
          sortField: "Seeders",
          sortDirection: "desc",
          qualityPreset: DEFAULT_QUALITY_PRESET,
          setQualityPreset: vi.fn(),
          handleSort: vi.fn(),
          handleSortSelect: vi.fn(),
          facets: DEFAULT_FACET_FILTERS,
          setFacets: vi.fn(),
        }}
        selection={{
          rowKeys: [],
          selectedKeys: new Set(),
          selectedVisibleResults: [],
          selectedVisibleCount: 0,
          allVisibleSelected: false,
          someVisibleSelected: false,
          handleToggleSelectAll: vi.fn(),
          handleToggleRowSelect: vi.fn(),
          handleClearSelection: vi.fn(),
          selectResults: vi.fn(),
          deselectResults: vi.fn(),
        }}
        overlays={{
          copiedAction: null,
          handleRowCopy: vi.fn(),
          inspectedResult: null,
          setInspectedResult: vi.fn(),
          drawerRestoreEl: null,
          handleInspectDetails: vi.fn(),
          handleCloseDetails: vi.fn(),
          showCompareModal: false,
          setShowCompareModal: vi.fn(),
          handleOpenCompare: vi.fn(),
          handleCloseCompare: vi.fn(),
          showShortcutsModal: false,
          setShowShortcutsModal: vi.fn(),
          shortcutsRestoreEl: null,
          handleOpenShortcuts: vi.fn(),
          handleCloseShortcuts: vi.fn(),
          singleKeyShortcutsEnabled: true,
          setSingleKeyShortcutsEnabled: vi.fn(),
        }}
        badgeActions={{
          isMobile: false,
          rowDensity: "comfortable",
          toggleRowDensity: vi.fn(),
          linkCopied: false,
          handleCopyLinkClick: vi.fn(),
          savingSearch: false,
          setSavingSearch: vi.fn(),
          searchSaved: false,
          saveSearchName: "",
          setSaveSearchName: vi.fn(),
          saveSearchCollection: "",
          setSaveSearchCollection: vi.fn(),
          saveSearchTags: "",
          setSaveSearchTags: vi.fn(),
          handleToggleSaveSearchForm: vi.fn(),
          handleSaveSearchSubmit: vi.fn(),
          handleCancelSaveSearch: vi.fn(),
          newOnly: false,
          handleToggleNewOnly: vi.fn(),
          handleMarkSavedSearchSeen: vi.fn(),
          handleFilterGenre: vi.fn(),
          handleFilterTag: vi.fn(),
          handleClearTextFilter: vi.fn(),
          handleClearFacetFilters: vi.fn(),
          handleClearIndexerFilters: vi.fn(),
          handleClearAllFilters: vi.fn(),
          handleBadgeClick: vi.fn(),
          handleReleaseGroupClick: vi.fn(),
          handleFilterReleaseGroup: vi.fn(),
          handleIndexerClick: vi.fn(),
        }}
        tableVirtuosoRef={{ current: null }}
        compareBtnRef={{ current: null }}
        announcePolite={vi.fn()}
      />
    );

    expect(await screen.findByText(/No results match/i)).toBeInTheDocument();
  });
});
