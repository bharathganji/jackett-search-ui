import { type ReactNode, StrictMode } from "react";

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { prefetchFuzzySearch } from "@/hooks/useFilteredResults";
import type { JackettSearchResult } from "@/types/search";

import { LiveAnnouncerProvider } from "./LiveAnnouncer";
import { ResultsTable } from "./ResultsTable";

beforeAll(async () => {
  await prefetchFuzzySearch();
});

// Mock react-virtuoso so all rows render synchronously in jsdom
vi.mock("react-virtuoso", () => ({
  Virtuoso: ({
    data,
    computeItemKey,
    itemContent,
  }: {
    data: JackettSearchResult[];
    computeItemKey?: (index: number, item: JackettSearchResult) => string;
    itemContent: (index: number, item: JackettSearchResult) => ReactNode;
  }) => (
    <div data-testid="virtuoso-list">
      {data.map((item, idx) => (
        <div key={computeItemKey ? computeItemKey(idx, item) : idx}>
          {itemContent(idx, item)}
        </div>
      ))}
    </div>
  ),
  TableVirtuoso: ({
    data,
    context,
    computeItemKey,
    fixedHeaderContent,
    itemContent,
    components,
  }: {
    data: JackettSearchResult[];
    context?: unknown;
    computeItemKey?: (index: number, item: JackettSearchResult) => string;
    fixedHeaderContent?: () => ReactNode;
    itemContent: (index: number, item: JackettSearchResult) => ReactNode;
    components?: {
      Table?: React.ComponentType<React.TableHTMLAttributes<HTMLTableElement>>;
      TableHead?: React.ComponentType<
        React.HTMLAttributes<HTMLTableSectionElement>
      >;
      TableRow?: React.ComponentType<
        React.HTMLAttributes<HTMLTableRowElement> & {
          item?: JackettSearchResult;
          context?: unknown;
          "data-index"?: number;
        }
      >;
    };
  }) => {
    const TableComp = components?.Table ?? ((props) => <table {...props} />);
    const HeadComp = components?.TableHead ?? ((props) => <thead {...props} />);
    const RowComp = components?.TableRow ?? ((props) => <tr {...props} />);
    return (
      <TableComp>
        {fixedHeaderContent && <HeadComp>{fixedHeaderContent()}</HeadComp>}
        <tbody>
          {data.map((item, idx) => (
            <RowComp
              key={computeItemKey ? computeItemKey(idx, item) : idx}
              item={item}
              context={context}
              data-index={idx}
            >
              {itemContent(idx, item)}
            </RowComp>
          ))}
        </tbody>
      </TableComp>
    );
  },
}));

const sampleResults: JackettSearchResult[] = [
  {
    Title: "Ubuntu 24.04 LTS",
    Link: "magnet:?xt=urn:btih:111",
    InfoHash: "111",
    Seeders: 300,
    Leechers: 15,
    Size: 4_294_967_296,
    IndexerId: "1337x",
    Year: 2024,
    Details: "https://example.com/1",
  },
  {
    Title: "Fedora 40 ISO",
    Link: "magnet:?xt=urn:btih:222",
    InfoHash: "222",
    Seeders: 120,
    Leechers: 4,
    Size: 2_147_483_648,
    IndexerId: "yts",
    Year: 2024,
    Details: "https://example.com/2",
  },
];

describe("ResultsTable", () => {
  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: 1024,
    });
  });

  it("renders results, supports fuzzy filtering, and copies magnet links", async () => {
    const user = userEvent.setup();
    const onCopy = vi.fn();

    render(
      <ResultsTable
        results={sampleResults}
        onCopy={onCopy}
        indexerFilter={{
          selectedIndexerFilters: [],
          onClearIndexerFilters: vi.fn(),
        }}
        searchQuery="linux"
      />
    );

    expect(screen.getByText("Ubuntu 24.04 LTS")).toBeInTheDocument();
    expect(screen.getByText("Fedora 40 ISO")).toBeInTheDocument();

    // Copy magnet link on row 1
    await user.click(
      screen.getByRole("button", {
        name: /copy magnet link for Ubuntu 24.04 LTS/i,
      })
    );
    expect(onCopy).toHaveBeenCalledWith("magnet", "magnet:?xt=urn:btih:111");

    // Fuzzy filter narrows results and highlights matched terms with <mark>
    const filterInput = screen.getByLabelText(/fuzzy filter search results/i);
    await user.type(filterInput, "Fedora");
    const fedoraTitleBtn = screen.getByRole("button", {
      name: "Fedora 40 ISO",
    });
    expect(fedoraTitleBtn).toBeInTheDocument();
    expect(fedoraTitleBtn.querySelector("mark")).toHaveTextContent("Fedora");
    expect(
      screen.queryByRole("button", { name: "Ubuntu 24.04 LTS" })
    ).not.toBeInTheDocument();
  });

  it("renders native table semantics with th[aria-sort], colSpan=2, and native button sort triggers", async () => {
    const user = userEvent.setup();

    render(
      <ResultsTable
        results={sampleResults}
        onCopy={vi.fn()}
        indexerFilter={{
          selectedIndexerFilters: [],
          onClearIndexerFilters: vi.fn(),
        }}
        searchQuery="linux"
      />
    );

    // Semantic section heading
    const heading = screen.getByRole("heading", { level: 2, name: /results/i });
    expect(heading).toBeInTheDocument();

    const table = screen.getByRole("table", { name: /search results/i });
    expect(table).toBeInTheDocument();

    const headers = within(table).getAllByRole("columnheader");
    expect(headers).toHaveLength(7);

    // Leading column contains select-all checkbox
    expect(
      within(headers[0]!).getByRole("checkbox", {
        name: /select all visible results/i,
      })
    ).toBeInTheDocument();

    // Seeds · Leechers spans both Seeders and Leechers columns and starts sorted descending
    const seedsHeader = headers[2]!;
    expect(seedsHeader).toHaveAttribute("colspan", "2");
    expect(seedsHeader).toHaveAttribute("aria-sort", "descending");
    const seedsButton = within(seedsHeader).getByRole("button", {
      name: /Seeds · Leechers/i,
    });
    expect(seedsButton).not.toHaveAttribute("aria-sort");

    // Clicking Seeds · Leechers toggles aria-sort to ascending
    await user.click(seedsButton);
    expect(seedsHeader).toHaveAttribute("aria-sort", "ascending");

    // Activating Title button via keyboard sets aria-sort on Title th
    const titleHeader = headers[1]!;
    const titleButton = within(titleHeader).getByRole("button", {
      name: /title/i,
    });
    titleButton.focus();
    await user.keyboard("{Enter}");
    expect(titleHeader).toHaveAttribute("aria-sort", "descending");
    expect(seedsHeader).toHaveAttribute("aria-sort", "none");

    await user.keyboard(" ");
    expect(titleHeader).toHaveAttribute("aria-sort", "ascending");
  });

  it("renders ResultsMobileCard on mobile viewports with Source label in name", async () => {
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: 375,
    });

    render(
      <ResultsTable
        results={sampleResults}
        onCopy={vi.fn()}
        indexerFilter={{
          selectedIndexerFilters: [],
          onClearIndexerFilters: vi.fn(),
        }}
        searchQuery="linux"
      />
    );

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    const mobileSourceLink = await screen.findByRole("link", {
      name: /^Source details for Ubuntu 24.04 LTS$/i,
    });
    expect(mobileSourceLink).toHaveAttribute("href", "https://example.com/1");
    expect(mobileSourceLink).toHaveAttribute("target", "_blank");
    expect(mobileSourceLink).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("renders HTTP torrent downloads and details as semantic external links with accurate labels and restores focus on filter clear", async () => {
    const user = userEvent.setup();
    const httpResult: JackettSearchResult = {
      Title: "Arch Linux ISO",
      Link: "https://tracker.example/download/arch.torrent",
      InfoHash: "333",
      Seeders: 50,
      Leechers: 2,
      Size: 1_073_741_824,
      IndexerId: "1337x",
      Year: 2024,
      Details: "https://tracker.example/details/333",
    };

    render(
      <ResultsTable
        results={[httpResult]}
        onCopy={vi.fn()}
        indexerFilter={{
          selectedIndexerFilters: [],
          onClearIndexerFilters: vi.fn(),
        }}
        searchQuery="arch"
      />
    );

    const downloadLink = screen.getByRole("link", {
      name: /download torrent for Arch Linux ISO/i,
    });
    expect(downloadLink).toHaveAttribute(
      "href",
      "/api/downloads/torrent?url=https%3A%2F%2Ftracker.example%2Fdownload%2Farch.torrent&filename=Arch+Linux+ISO"
    );
    expect(downloadLink).toHaveAttribute("download");

    const detailsLink = screen.getByRole("link", {
      name: /open source details for Arch Linux ISO/i,
    });
    expect(detailsLink).toHaveAttribute(
      "href",
      "https://tracker.example/details/333"
    );

    // Clearing filter text restores focus to the filter input
    const filterInput = screen.getByLabelText(/fuzzy filter search results/i);
    await user.type(filterInput, "Arch");
    const clearTextBtn = screen.getByRole("button", {
      name: /clear filter text/i,
    });
    await user.click(clearTextBtn);
    expect(filterInput).toHaveValue("");
    expect(document.activeElement).toBe(filterInput);

    // Clear all filters restores focus to the filter input
    await user.type(filterInput, "Arch");
    const clearAllBtn = screen.getByRole("button", {
      name: /clear all filters/i,
    });
    await user.click(clearAllBtn);
    await waitFor(() => {
      expect(document.activeElement).toBe(filterInput);
    });
  });

  it("suppresses live announcements while streaming and announces final count when streaming completes", () => {
    vi.useFakeTimers();
    const rafSpy = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((cb) => {
        cb(0);
        return 1;
      });

    const { rerender } = render(
      <LiveAnnouncerProvider>
        <ResultsTable
          results={[sampleResults[0]!]}
          onCopy={vi.fn()}
          indexerFilter={{
            selectedIndexerFilters: [],
            onClearIndexerFilters: vi.fn(),
          }}
          searchQuery="linux"
          isStreaming={true}
        />
      </LiveAnnouncerProvider>
    );

    // While streaming, updates produce no count speech
    rerender(
      <LiveAnnouncerProvider>
        <ResultsTable
          results={sampleResults}
          onCopy={vi.fn()}
          indexerFilter={{
            selectedIndexerFilters: [],
            onClearIndexerFilters: vi.fn(),
          }}
          searchQuery="linux"
          isStreaming={true}
        />
      </LiveAnnouncerProvider>
    );

    act(() => {
      vi.advanceTimersByTime(600);
    });
    const statusRegion = screen.getByRole("status");
    expect(statusRegion).toHaveTextContent("");

    // When streaming completes, final count is announced
    rerender(
      <LiveAnnouncerProvider>
        <ResultsTable
          results={sampleResults}
          onCopy={vi.fn()}
          indexerFilter={{
            selectedIndexerFilters: [],
            onClearIndexerFilters: vi.fn(),
          }}
          searchQuery="linux"
          isStreaming={false}
        />
      </LiveAnnouncerProvider>
    );

    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(statusRegion).toHaveTextContent("2 results shown");

    // Filtering announces updated count after debounce
    const filterInput = screen.getByLabelText(/fuzzy filter search results/i);
    fireEvent.change(filterInput, { target: { value: "Fedora" } });

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(statusRegion).toHaveTextContent("1 result shown");

    rafSpy.mockRestore();
    vi.useRealTimers();
  });

  it("supports structured facet filters, Showing X of Y count, and EmptyFilterState recovery", async () => {
    const user = userEvent.setup();
    const richResults: JackettSearchResult[] = [
      {
        ...sampleResults[0]!,
        Title: "Ubuntu 24.04 LTS 1080p x264",
        Seeders: 60,
        Size: 4_294_967_296,
        DownloadVolumeFactor: 0,
      },
      {
        ...sampleResults[1]!,
        Title: "Fedora 40 ISO 2160p HEVC",
        Seeders: 0,
        Size: 12_884_901_888,
        DownloadVolumeFactor: 1,
      },
    ];

    render(
      <ResultsTable
        results={richResults}
        onCopy={vi.fn()}
        indexerFilter={{
          selectedIndexerFilters: [],
          onClearIndexerFilters: vi.fn(),
        }}
        searchQuery="linux"
      />
    );

    // Select 2160p quality first (1 match), then combine with Hide dead -> 0 visible results -> EmptyFilterState
    const uhdBtn = screen.getByRole("button", { name: /^2160p \(1\)$/i });
    await user.click(uhdBtn);
    expect(uhdBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/Showing 1 of 2/i)).toBeInTheDocument();

    const hideDeadBtn = screen.getByRole("button", { name: /hide dead/i });
    await user.click(hideDeadBtn);
    expect(hideDeadBtn).toHaveAttribute("aria-pressed", "true");
    expect(
      await screen.findByText(/No results match your current filters/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/matching results are hidden by/i)
    ).toBeInTheDocument();

    // Clear all filters restores both rows (click the button inside EmptyFilterState or toolbar)
    const clearAllBtns = screen.getAllByRole("button", {
      name: /clear all filters/i,
    });
    await user.click(clearAllBtns[clearAllBtns.length - 1]!);
    expect(
      screen.getByRole("button", { name: "Fedora 40 ISO 2160p HEVC" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Ubuntu 24.04 LTS 1080p x264" })
    ).toBeInTheDocument();
  });

  it("supports batch selection, sticky bulk bar actions, and bookmarking", async () => {
    const user = userEvent.setup();
    const onBulkCopyMagnets = vi.fn();
    const onExportMagnetsTxt = vi.fn();
    const onSaveMany = vi.fn();
    const onToggleSaved = vi.fn();

    render(
      <ResultsTable
        results={sampleResults}
        onCopy={vi.fn()}
        indexerFilter={{
          selectedIndexerFilters: [],
          onClearIndexerFilters: vi.fn(),
        }}
        searchQuery="linux"
        savedAndExport={{
          onBulkCopyMagnets,
          onExportMagnetsTxt,
          onSaveMany,
          onToggleSave: onToggleSaved,
        }}
      />
    );

    const selectAll = screen.getByRole("checkbox", {
      name: /select all visible results/i,
    });
    await user.click(selectAll);

    expect(await screen.findByText("2 selected")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /copy magnets/i }));
    expect(onBulkCopyMagnets).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ InfoHash: "111" }),
        expect.objectContaining({ InfoHash: "222" }),
      ])
    );

    await user.click(screen.getByRole("button", { name: /^export$/i }));
    await user.click(
      screen.getByRole("menuitem", { name: /magnets \(\.txt\)/i })
    );
    expect(onExportMagnetsTxt).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /save selected/i }));
    expect(onSaveMany).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /clear selection/i }));
    expect(screen.queryByText("2 selected")).not.toBeInTheDocument();

    // Row bookmark toggle
    await user.click(
      screen.getByRole("button", { name: /save Ubuntu 24\.04 LTS/i })
    );
    expect(onToggleSaved).toHaveBeenCalledWith(
      expect.objectContaining({ InfoHash: "111" })
    );
  });

  it("lazily mounts TvEpisodeCoverageSection only for TV results and omits BulkActionBar when no rows are selected", async () => {
    const tvResults: JackettSearchResult[] = [
      {
        Title: "Severance.S01E01.1080p.WEB-DL.H264-NTb",
        IndexerId: "tracker-tv",
        Size: 1_500_000_000,
        Seeders: 40,
        Leechers: 2,
        Year: 2022,
        CategoryDesc: "TV",
        InfoHash: "tv-1",
        Link: "https://example.com/tv-1.torrent",
        MagnetUri: "magnet:?xt=urn:btih:tv-1",
        Details: "https://example.com/tv-1",
      },
      {
        Title: "Severance.S01E02.1080p.WEB-DL.H264-NTb",
        IndexerId: "tracker-tv",
        Size: 1_600_000_000,
        Seeders: 35,
        Leechers: 1,
        Year: 2022,
        CategoryDesc: "TV",
        InfoHash: "tv-2",
        Link: "https://example.com/tv-2.torrent",
        MagnetUri: "magnet:?xt=urn:btih:tv-2",
        Details: "https://example.com/tv-2",
      },
    ];

    render(
      <ResultsTable
        results={tvResults}
        onCopy={vi.fn()}
        indexerFilter={{
          selectedIndexerFilters: [],
          onClearIndexerFilters: vi.fn(),
        }}
        searchQuery="severance"
      />
    );

    expect(await screen.findByText("Season Coverage")).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: /bulk selection actions/i })
    ).not.toBeInTheDocument();
  });

  it("supports keyboard navigation, details drawer, shortcuts modal, and Copy search link", async () => {
    const user = userEvent.setup();
    const onCopy = vi.fn();
    const onCopySearchLink = vi.fn();

    render(
      <ResultsTable
        results={[
          {
            ...sampleResults[0]!,
            CategoryDesc: "Software/Linux",
            PublishDate: new Date().toISOString(),
            Grabs: 42,
            DownloadLink: "https://example.com/ubuntu.torrent",
          },
          sampleResults[1]!,
        ]}
        onCopy={onCopy}
        indexerFilter={{
          selectedIndexerFilters: [],
          onClearIndexerFilters: vi.fn(),
        }}
        searchQuery="linux"
        savedAndExport={{ onCopySearchLink }}
      />
    );

    // Copy search link
    await user.click(screen.getByRole("button", { name: /copy search link/i }));
    expect(onCopySearchLink).toHaveBeenCalledTimes(1);

    // Move active row down with j (first j -> row 0, second j -> row 1) and copy with c
    await user.keyboard("j");
    await user.keyboard("j");
    await user.keyboard("c");
    expect(onCopy).toHaveBeenCalledWith("magnet", "magnet:?xt=urn:btih:222");

    // Move back up to row 0 with k and open details drawer with d
    await user.keyboard("k");
    await user.keyboard("d");
    const drawer = await screen.findByRole("dialog", {
      name: /torrent details/i,
    });
    expect(drawer).toBeInTheDocument();
    expect(within(drawer).getByText("Software/Linux")).toBeInTheDocument();
    expect(within(drawer).getByText("42")).toBeInTheDocument();
    expect(
      within(drawer).getByRole("link", { name: /download \.torrent/i })
    ).toHaveAttribute(
      "href",
      "/api/downloads/torrent?url=https%3A%2F%2Fexample.com%2Fubuntu.torrent&filename=Ubuntu+24.04+LTS"
    );

    // Escape closes details drawer
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("dialog", { name: /torrent details/i })
    ).not.toBeInTheDocument();

    // '?' opens KeyboardShortcutsModal and Escape closes it
    await user.keyboard("?");
    expect(
      await screen.findByRole("dialog", { name: /keyboard shortcuts/i })
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("dialog", { name: /keyboard shortcuts/i })
    ).not.toBeInTheDocument();

    // '/' focuses fuzzy filter input
    await user.keyboard("/");
    expect(document.activeElement).toBe(
      screen.getByLabelText(/fuzzy filter search results/i)
    );
  });

  it("toggles active column sort from desc to asc on first click under StrictMode", async () => {
    const user = userEvent.setup();

    render(
      <StrictMode>
        <ResultsTable
          results={sampleResults}
          onCopy={vi.fn()}
          indexerFilter={{
            selectedIndexerFilters: [],
            onClearIndexerFilters: vi.fn(),
          }}
          searchQuery="linux"
        />
      </StrictMode>
    );

    const table = screen.getByRole("table", { name: /search results/i });
    const seedsHeader = within(table).getAllByRole("columnheader")[2]!;
    expect(seedsHeader).toHaveAttribute("aria-sort", "descending");

    const seedsButton = within(seedsHeader).getByRole("button", {
      name: /Seeds · Leechers/i,
    });
    await user.click(seedsButton);
    expect(seedsHeader).toHaveAttribute("aria-sort", "ascending");
  });

  it("isolates copy feedback and row selection when two indexers return the same InfoHash", async () => {
    const user = userEvent.setup();
    const onCopy = vi.fn();
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const duplicateHashResults: JackettSearchResult[] = [
      {
        ...sampleResults[0]!,
        IndexerId: "1337x",
        Seeders: 300,
      },
      {
        ...sampleResults[0]!,
        IndexerId: "nyaa",
        Seeders: 150,
      },
    ];

    render(
      <ResultsTable
        results={duplicateHashResults}
        onCopy={onCopy}
        indexerFilter={{
          selectedIndexerFilters: [],
          onClearIndexerFilters: vi.fn(),
        }}
        searchQuery="ubuntu"
      />
    );

    const copyButtons = screen.getAllByRole("button", {
      name: /copy magnet link for Ubuntu 24.04 LTS/i,
    });
    expect(copyButtons).toHaveLength(2);

    // Click only the first row's copy button
    await user.click(copyButtons[0]!);
    expect(onCopy).toHaveBeenCalledTimes(1);

    // Only one row should switch to "Magnet link copied to clipboard"
    expect(
      screen.getAllByRole("button", {
        name: /magnet link copied to clipboard/i,
      })
    ).toHaveLength(1);
    expect(
      screen.getAllByRole("button", {
        name: /copy magnet link for Ubuntu 24.04 LTS/i,
      })
    ).toHaveLength(1);

    // No React duplicate-key warnings
    expect(consoleErrorSpy).not.toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });

  it("supports toggling single-key shortcuts off/on (WCAG 2.1.4), roving tabIndex without aria-selected on tr, proxied keyboard download, and batchSending state", async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    const torrentOnlyResult: JackettSearchResult = {
      ...sampleResults[0]!,
      MagnetUri: null,
      Link: "https://tracker.example/file.torrent",
      DownloadLink: "https://tracker.example/file.torrent",
    };

    const { rerender } = render(
      <ResultsTable
        results={[torrentOnlyResult, sampleResults[1]!]}
        onCopy={vi.fn()}
        indexerFilter={{
          selectedIndexerFilters: [],
          onClearIndexerFilters: vi.fn(),
        }}
        searchQuery="ubuntu"
        downloads={{
          onBulkSendToClient: vi.fn(),
          activeClientName: "qBittorrent",
          batchSending: false,
        }}
      />
    );

    const table = screen.getByRole("table", { name: /search results/i });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows[0]).not.toHaveAttribute("aria-selected");
    expect(rows[0]).toHaveAttribute("tabindex", "0");
    expect(rows[1]).toHaveAttribute("tabindex", "-1");

    // Pressing 'j' moves roving tabIndex & real DOM focus to row 0, and 'Enter' opens proxied torrent URL
    await user.keyboard("j");
    expect(rows[0]).toHaveAttribute("tabindex", "0");
    expect(rows[1]).toHaveAttribute("tabindex", "-1");
    await waitFor(() => {
      expect(document.activeElement).toBe(rows[0]);
    });
    await user.keyboard("{Enter}");
    expect(openSpy).toHaveBeenCalledWith(
      "/api/downloads/torrent?url=https%3A%2F%2Ftracker.example%2Ffile.torrent&filename=Ubuntu+24.04+LTS",
      "_blank",
      "noopener,noreferrer"
    );

    // Open KeyboardShortcutsModal with '?' and disable single-key shortcuts
    await user.keyboard("?");
    const dialog = await screen.findByRole("dialog", {
      name: /keyboard shortcuts/i,
    });
    const toggle = within(dialog).getByRole("switch", {
      name: /enable single-key shortcuts/i,
    });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(
      window.localStorage.getItem("jackett-single-key-shortcuts-enabled")
    ).toBe("false");

    await user.keyboard("{Escape}");

    // With single-key shortcuts disabled, '/' must not focus filter input
    const filterInput = screen.getByLabelText(/fuzzy filter search results/i);
    await user.keyboard("/");
    expect(document.activeElement).not.toBe(filterInput);

    // Select a row and verify batchSending disables bulk send button
    await user.click(
      screen.getByRole("checkbox", { name: /select Ubuntu 24\.04 LTS/i })
    );
    rerender(
      <ResultsTable
        results={[torrentOnlyResult, sampleResults[1]!]}
        onCopy={vi.fn()}
        indexerFilter={{
          selectedIndexerFilters: [],
          onClearIndexerFilters: vi.fn(),
        }}
        searchQuery="ubuntu"
        downloads={{
          onBulkSendToClient: vi.fn(),
          activeClientName: "qBittorrent",
          batchSending: true,
        }}
      />
    );
    const sendingBtn = await screen.findByRole("button", { name: /sending/i });
    expect(sendingBtn).not.toBeDisabled();
    expect(sendingBtn).toHaveAttribute("aria-disabled", "true");
    expect(sendingBtn).toHaveAttribute("aria-busy", "true");

    openSpy.mockRestore();
    window.localStorage.clear();
  });
});
