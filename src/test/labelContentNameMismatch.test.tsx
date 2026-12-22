import { render } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";

import { Header } from "@/components/Header";
import { SavedSearchesPopover } from "@/components/SavedSearchesPopover";
import { ResultsMobileCard } from "@/components/results/ResultsMobileCard";
import { ResultsToolbarHeader } from "@/components/results/ResultsToolbarHeader";
import { SearchSuggestionsGrid } from "@/components/search/SearchSuggestionsGrid";
import type { DownloadClientInfo } from "@/lib/api";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import type { JackettSearchResult } from "@/types/search";

const sampleClient: DownloadClientInfo = {
  id: "qbit",
  type: "qbittorrent",
  name: "qBittorrent",
  configured: true,
  reachable: true,
  categories: ["movies"],
  category_save_paths: {},
  available_tags: [],
  default_save_path: null,
  default_category: "movies",
  default_tags: [],
  default_paused: false,
  supports_categories: true,
  supports_tags: true,
  supports_paused: true,
  supports_save_path: true,
};

const sampleResult: JackettSearchResult = {
  Title: "Dune.Part.Two.2024.2160p.WEB-DL.HEVC-NTb",
  IndexerId: "1337x",
  Size: 12 * 1024 ** 3,
  Seeders: 120,
  Leechers: 10,
  InfoHash: "abcdef1234567890abcdef1234567890abcdef12",
  Year: 2024,
  MagnetUri: "magnet:?xt=urn:btih:abcdef1234567890abcdef1234567890abcdef12",
  Link: "https://1337x.to/torrent/1",
  Details: "https://1337x.to/details/1",
};

describe("axe-core WCAG regression suite", () => {
  it("has zero label-content-name-mismatch violations across Header, SavedSearchesPopover, ResultsToolbarHeader, and ResultsMobileCard", async () => {
    const { container } = render(
      <div>
        <Header
          onResetHome={vi.fn()}
          showHomeAction={true}
          savedCount={3}
          onOpenSaved={vi.fn()}
          downloadClients={[sampleClient]}
          activeDownloadClient={sampleClient}
          selectedDownloadClientId="qbit"
          onSelectDownloadClient={vi.fn()}
          downloadCategory="movies"
          onDownloadCategoryChange={vi.fn()}
          downloadPaused={false}
          onDownloadPausedChange={vi.fn()}
          onOpenDownloadsQueue={vi.fn()}
          downloadsActiveCount={2}
          onOpenBackup={vi.fn()}
        />
        <SavedSearchesPopover
          savedSearches={[
            {
              id: "s1",
              name: "4K Movies",
              createdAt: 1,
              state: {
                q: "dune",
                indexers: [],
                categories: [],
                fi: [],
                f: "",
                sort: "Seeders",
                dir: "desc",
                facets: DEFAULT_FACET_FILTERS,
              },
            },
          ]}
          onApplySavedSearch={vi.fn()}
          onDeleteSavedSearch={vi.fn()}
        />
        <ResultsToolbarHeader
          headingId="results-heading"
          isAnyFilterActive={false}
          totalResults={10}
          unfilteredCount={10}
          isMobile={false}
          sortField="Seeders"
          sortDirection="desc"
          rowDensity="compact"
          onToggleRowDensity={vi.fn()}
          hasPublishDates={true}
          selectedIndexerFilterCount={0}
          hasSaveSearch={true}
          searchSaved={false}
          saveSearchBtnRef={{ current: null }}
          onToggleSaveSearchForm={vi.fn()}
          hasCopySearchLink={true}
          linkCopied={false}
          onCopySearchLink={vi.fn()}
          shortcutsBtnRef={{ current: null }}
          onOpenShortcuts={vi.fn()}
          onSort={vi.fn()}
        />
        <ResultsMobileCard
          result={sampleResult}
          rowIndex={0}
          copiedType={null}
          onCopy={vi.fn()}
          onSendToClient={vi.fn()}
          activeClientName="qBittorrent"
          isSentToClient={true}
          onToggleSave={vi.fn()}
          onBadgeClick={vi.fn()}
          onReleaseGroupClick={vi.fn()}
          onIndexerClick={vi.fn()}
        />
      </div>
    );

    const results = await axe.run(container, {
      runOnly: {
        type: "rule",
        values: ["label-content-name-mismatch"],
      },
    });
    expect(results.violations).toEqual([]);
  });

  it("has zero aria-required-children or aria-required-parent violations on SearchSuggestionsGrid", async () => {
    const { container } = render(
      <SearchSuggestionsGrid
        gridId="test-suggestions"
        query="dune"
        suggestions={[
          {
            text: "Dune 4K",
            kind: "saved",
            recipe: {
              id: "r1",
              name: "Dune 4K",
              createdAt: 1,
              state: {
                q: "dune",
                indexers: [],
                categories: [],
                fi: [],
                f: "",
                sort: "Seeders",
                dir: "desc",
                facets: DEFAULT_FACET_FILTERS,
              },
            },
          },
          { text: "dune 2024", kind: "recent" },
        ]}
        activeRow={0}
        activeCol={0}
        onHoverCell={vi.fn()}
        onSelectSuggestion={vi.fn()}
        onRemoveSuggestion={vi.fn()}
        onClearHistory={vi.fn()}
      />
    );

    const results = await axe.run(container, {
      runOnly: {
        type: "rule",
        values: ["aria-required-children", "aria-required-parent"],
      },
    });
    expect(results.violations).toEqual([]);
  });
});
