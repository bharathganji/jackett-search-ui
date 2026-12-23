import { fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";

import { Header } from "@/components/Header";
import { SavedSearchesPopover } from "@/components/SavedSearchesPopover";
import { DownloadQueueToolbar } from "@/components/downloads/DownloadQueueToolbar";
import { SavedTorrentCard } from "@/components/downloads/SavedTorrentCard";
import { ResultsMobileCard } from "@/components/results/ResultsMobileCard";
import { ResultsToolbarHeader } from "@/components/results/ResultsToolbarHeader";
import { SearchSuggestionsGrid } from "@/components/search/SearchSuggestionsGrid";
import { Tabs } from "@/components/ui/tabs";
import type { DownloadClientInfo } from "@/lib/api";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import type { JackettSearchResult } from "@/types/search";

function normalizeLabelText(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

function getComputedControlName(control: HTMLElement): string {
  const ariaLabel = control.getAttribute("aria-label");
  if (ariaLabel && ariaLabel.trim()) {
    return normalizeLabelText(ariaLabel);
  }
  const labelledBy = control.getAttribute("aria-labelledby");
  if (labelledBy) {
    const parts = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? "")
      .join(" ");
    if (parts.trim()) return normalizeLabelText(parts);
  }
  const id = control.getAttribute("id");
  if (id) {
    const labels = Array.from(
      document.querySelectorAll<HTMLLabelElement>(`label[for="${id}"]`)
    );
    const joined = labels.map((l) => l.textContent ?? "").join(" ");
    if (joined.trim()) return normalizeLabelText(joined);
  }
  return normalizeLabelText(control.textContent ?? "");
}

function assertVisibleLabelsMatchAccessibleNames(container: HTMLElement) {
  const labels = Array.from(
    container.querySelectorAll<HTMLLabelElement>("label[for]")
  );
  expect(labels.length).toBeGreaterThan(0);
  for (const label of labels) {
    if (label.classList.contains("sr-only")) continue;
    const forId = label.getAttribute("for");
    if (!forId) continue;
    const control = document.getElementById(forId);
    if (!control) continue;
    const visibleText = normalizeLabelText(label.textContent ?? "");
    if (!visibleText) continue;
    const accessibleName = getComputedControlName(control);
    expect(
      accessibleName,
      `Control #${forId} accessible name "${accessibleName}" must contain visible label "${visibleText}"`
    ).toContain(visibleText);
  }
}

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

  it("ensures every visible <label htmlFor> control in DownloadQueueToolbar (Tags & Labels) and SavedTorrentCard (edit mode) preserves WCAG 2.2 SC 2.5.3 label parity", async () => {
    const queueTabs = [
      { id: "all" as const, label: "All", count: 2 },
      { id: "downloading" as const, label: "Downloading", count: 1 },
      { id: "seeding" as const, label: "Seeding", count: 1 },
      { id: "paused" as const, label: "Paused", count: 0 },
      { id: "error" as const, label: "Error", count: 0 },
    ];

    const { container } = render(
      <div>
        <Tabs
          value="all"
          onValueChange={vi.fn()}
          idPrefix="qb-tags"
          sharedPanel
        >
          <DownloadQueueToolbar
            tabs={queueTabs}
            activeTab="all"
            queueSearch=""
            sortKey="added_desc"
            onQueueSearchChange={vi.fn()}
            onSortKeyChange={vi.fn()}
            supportsCategories={true}
            supportsTags={true}
            tagLabel="Tags"
            categories={["movies"]}
            tags={["4k"]}
            selectedCategory=""
            selectedTag=""
            onCategoryChange={vi.fn()}
            onTagChange={vi.fn()}
          />
        </Tabs>
        <Tabs
          value="all"
          onValueChange={vi.fn()}
          idPrefix="tr-labels"
          sharedPanel
        >
          <DownloadQueueToolbar
            tabs={queueTabs}
            activeTab="all"
            queueSearch=""
            sortKey="added_desc"
            onQueueSearchChange={vi.fn()}
            onSortKeyChange={vi.fn()}
            supportsCategories={false}
            supportsTags={true}
            tagLabel="Labels"
            categories={[]}
            tags={["linux"]}
            selectedCategory=""
            selectedTag=""
            onCategoryChange={vi.fn()}
            onTagChange={vi.fn()}
          />
        </Tabs>
        <SavedTorrentCard
          item={{
            ...sampleResult,
            savedKey: "hash-1",
            savedAt: "2026-01-01T00:00:00.000Z",
            collection: "Sci-Fi",
            tags: ["4k"],
          }}
          index={0}
          onCopySingle={vi.fn()}
          onRemove={vi.fn()}
          onUpdateMeta={vi.fn()}
        />
      </div>
    );

    fireEvent.click(
      screen.getByRole("button", { name: /organize collection and tags/i })
    );

    assertVisibleLabelsMatchAccessibleNames(container);

    const results = await axe.run(container, {
      runOnly: {
        type: "rule",
        values: ["label-content-name-mismatch"],
      },
    });
    expect(results.violations).toEqual([]);
  });
});
