import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { computeFacetCounts } from "@/lib/facetCounts";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import { resolveQualityProfile } from "@/lib/qualityProfiles";

import { ResultsTableHeaderSection } from "./ResultsTableHeaderSection";

describe("ResultsTableHeaderSection", () => {
  it("renders Results heading with result count and filter input", () => {
    render(
      <ResultsTableHeaderSection
        headingId="results-heading"
        resultsCount={5}
        selectedIndexerFilterCount={0}
        hasPublishDates={false}
        isAnyFilterActive={false}
        activeFacetCount={0}
        hasActiveReleaseRules={false}
        bypassReleaseRules={false}
        qualityPreset={DEFAULT_QUALITY_PRESET}
        activeNewOnly={false}
        exclusions={[]}
        showVideoFacetGroups={false}
        liveInfoHashes={undefined}
        filters={{
          filterInput: "",
          setFilterInput: vi.fn(),
          deferredFilter: "",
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
        filtered={{
          sortedResults: [],
          baseForFacets: [],
          totalResults: 5,
          isFuzzyLoading: false,
          blockedByRulesCount: 0,
          hiddenInResultsCount: 0,
          hasVideoFacets: false,
          hasTvResults: false,
          hasAudioResults: false,
          hasBookResults: false,
          availableSeasons: [],
          availableAudio: [],
          availableLanguages: [],
          availableAudioFlags: [],
          availableEditions: [],
          availableReleaseGroups: [],
          availableMusicFormats: [],
          availableMusicMedia: [],
          availableBookFormats: [],
          availableGenres: [],
          availableTags: [],
          hasTrackerTypes: false,
          hasFreeleech: false,
          availableYears: [],
          facetCounts: computeFacetCounts([], DEFAULT_FACET_FILTERS, []),
          activeQualityProfile: resolveQualityProfile(
            DEFAULT_QUALITY_PRESET,
            []
          ),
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
        filterInputRef={{ current: null }}
        saveSearchBtnRef={{ current: null }}
        shortcutsBtnRef={{ current: null }}
        onOpenShortcuts={vi.fn()}
        onStageMissingEpisodes={vi.fn()}
      />
    );

    expect(
      screen.getByRole("heading", { name: "Results" })
    ).toBeInTheDocument();
    expect(screen.getByText("(5)")).toBeInTheDocument();
  });
});
