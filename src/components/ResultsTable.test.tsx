import type { ReactNode } from "react";

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { LiveAnnouncerProvider } from "./LiveAnnouncer";
import { ResultsTable } from "./ResultsTable";

// Mock react-virtuoso so all rows render synchronously in jsdom
vi.mock("react-virtuoso", () => ({
  Virtuoso: ({
    data,
    itemContent,
  }: {
    data: JackettSearchResult[];
    itemContent: (index: number, item: JackettSearchResult) => ReactNode;
  }) => (
    <div data-testid="virtuoso-list">
      {data.map((item, idx) => (
        <div key={item.InfoHash || idx}>{itemContent(idx, item)}</div>
      ))}
    </div>
  ),
  TableVirtuoso: ({
    data,
    fixedHeaderContent,
    itemContent,
    components,
  }: {
    data: JackettSearchResult[];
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
            <RowComp key={item.InfoHash || idx} item={item}>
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
        indexers={[]}
        selectedIndexerFilters={[]}
        searchQuery="linux"
        onClearIndexerFilters={vi.fn()}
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

    // Fuzzy filter narrows results
    const filterInput = screen.getByLabelText(/fuzzy filter search results/i);
    await user.type(filterInput, "Fedora");
    expect(screen.getByText("Fedora 40 ISO")).toBeInTheDocument();
    expect(screen.queryByText("Ubuntu 24.04 LTS")).not.toBeInTheDocument();
  });

  it("renders native table semantics with th[aria-sort], colSpan=2, and native button sort triggers", async () => {
    const user = userEvent.setup();

    render(
      <ResultsTable
        results={sampleResults}
        onCopy={vi.fn()}
        indexers={[]}
        selectedIndexerFilters={[]}
        searchQuery="linux"
        onClearIndexerFilters={vi.fn()}
      />
    );

    // Semantic section heading
    const heading = screen.getByRole("heading", { level: 2, name: /results/i });
    expect(heading).toBeInTheDocument();

    const table = screen.getByRole("table", { name: /search results/i });
    expect(table).toBeInTheDocument();

    const headers = within(table).getAllByRole("columnheader");
    expect(headers).toHaveLength(6);

    // Seeds · Leechers spans both Seeders and Leechers columns and starts sorted descending
    const seedsHeader = headers[1]!;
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
    const titleHeader = headers[0]!;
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

  it("renders ResultsMobileCard on mobile viewports with Source label in name", () => {
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: 375,
    });

    render(
      <ResultsTable
        results={sampleResults}
        onCopy={vi.fn()}
        indexers={[]}
        selectedIndexerFilters={[]}
        searchQuery="linux"
        onClearIndexerFilters={vi.fn()}
      />
    );

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    const mobileSourceLink = screen.getByRole("link", {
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
        indexers={[]}
        selectedIndexerFilters={[]}
        searchQuery="arch"
        onClearIndexerFilters={vi.fn()}
      />
    );

    const downloadLink = screen.getByRole("link", {
      name: /download torrent for Arch Linux ISO/i,
    });
    expect(downloadLink).toHaveAttribute(
      "href",
      "https://tracker.example/download/arch.torrent"
    );
    expect(downloadLink).toHaveAttribute("target", "_blank");
    expect(downloadLink).toHaveAttribute("rel", "noopener noreferrer");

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
    expect(document.activeElement).toBe(filterInput);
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
          indexers={[]}
          selectedIndexerFilters={[]}
          searchQuery="linux"
          onClearIndexerFilters={vi.fn()}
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
          indexers={[]}
          selectedIndexerFilters={[]}
          searchQuery="linux"
          onClearIndexerFilters={vi.fn()}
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
          indexers={[]}
          selectedIndexerFilters={[]}
          searchQuery="linux"
          onClearIndexerFilters={vi.fn()}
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
  });
});
