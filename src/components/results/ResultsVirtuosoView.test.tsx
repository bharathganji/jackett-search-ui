import { createRef, useMemo } from "react";

import { render, screen, waitFor } from "@testing-library/react";
import type { TableVirtuosoHandle } from "react-virtuoso";
import { describe, expect, it, vi } from "vitest";

import { ResultsTable } from "@/components/ResultsTable";
import type { DownloadTorrentItem } from "@/lib/api";
import type { LiveStatusBadge } from "@/lib/downloadStatus";
import type { JackettSearchResult } from "@/types/search";

import { ResultsVirtuosoView } from "./ResultsVirtuosoView";

const capturedDesktopItemContents: unknown[] = [];
const capturedMobileItemContents: unknown[] = [];

vi.mock("react-virtuoso", () => ({
  TableVirtuoso: ({
    data = [],
    itemContent,
  }: {
    data?: JackettSearchResult[];
    itemContent?: (index: number, item: JackettSearchResult) => React.ReactNode;
  }) => {
    capturedDesktopItemContents.push(itemContent);
    return (
      <table>
        <tbody>
          {data.map((item, idx) => (
            <tr key={idx}>{itemContent?.(idx, item)}</tr>
          ))}
        </tbody>
      </table>
    );
  },
  Virtuoso: ({
    data = [],
    itemContent,
  }: {
    data?: JackettSearchResult[];
    itemContent?: (index: number, item: JackettSearchResult) => React.ReactNode;
  }) => {
    capturedMobileItemContents.push(itemContent);
    return (
      <div>
        {data.map((item, idx) => (
          <div key={idx}>{itemContent?.(idx, item)}</div>
        ))}
      </div>
    );
  },
}));

const sampleResult: JackettSearchResult = {
  Title: "Ubuntu.24.04.LTS.iso",
  Link: "magnet:?xt=urn:btih:abc123",
  InfoHash: "abc123",
  Seeders: 100,
  Leechers: 10,
  Size: 2 * 1024 ** 3,
  IndexerId: "1337x",
  Year: 2024,
  Details: "https://example.com/1",
};

function makeTorrent(
  overrides: Partial<DownloadTorrentItem> = {}
): DownloadTorrentItem {
  return {
    info_hash: "abc123",
    name: "Ubuntu.24.04.LTS.iso",
    state: "downloading",
    progress: 0.42,
    size: 2 * 1024 ** 3,
    download_speed: 500_000,
    upload_speed: 0,
    eta: 120,
    category: null,
    tags: [],
    save_path: null,
    ...overrides,
  };
}

describe("ResultsVirtuosoView & ResultsTable liveBadgeByHash stability", () => {
  it("keeps TableVirtuoso and Virtuoso itemContent refs identical on speed/ETA-only ticks when liveBadgeByHash is stable", async () => {
    capturedDesktopItemContents.length = 0;
    capturedMobileItemContents.length = 0;

    const sortedResults = [sampleResult];
    const rowKeys = ["row-1"];
    const selectedKeys = new Set<string>();
    const onRowActivate = vi.fn();
    const onToggleSelectAll = vi.fn();
    const onToggleRowSelect = vi.fn();
    const onSort = vi.fn();
    const onRowCopy = vi.fn();
    const onInspectDetails = vi.fn();
    const tableVirtuosoRef = createRef<TableVirtuosoHandle | null>();

    const badgeMap1 = new Map<string, LiveStatusBadge>([
      [
        "abc123",
        {
          label: "Downloading 42%",
          tone: "info",
          title: "Ubuntu — Downloading (42%)",
        },
      ],
    ]);
    const statusTick1 = new Map<string, DownloadTorrentItem>([
      ["abc123", makeTorrent({ download_speed: 500_000, eta: 120 })],
    ]);
    const statusTick2 = new Map<string, DownloadTorrentItem>([
      ["abc123", makeTorrent({ download_speed: 750_000, eta: 90 })],
    ]);

    const { rerender } = render(
      <ResultsVirtuosoView
        isMobile={false}
        sortedResults={sortedResults}
        rowKeys={rowKeys}
        activeRowIndex={null}
        onRowActivate={onRowActivate}
        selectedKeys={selectedKeys}
        allVisibleSelected={false}
        someVisibleSelected={false}
        onToggleSelectAll={onToggleSelectAll}
        onToggleRowSelect={onToggleRowSelect}
        sortField="Seeders"
        sortDirection="desc"
        onSort={onSort}
        copiedAction={null}
        onRowCopy={onRowCopy}
        searchQuery="ubuntu"
        deferredFilter=""
        onInspectDetails={onInspectDetails}
        liveStatusByHash={statusTick1}
        liveBadgeByHash={badgeMap1}
        tableVirtuosoRef={tableVirtuosoRef}
      />
    );

    expect(screen.getByText("Downloading 42%")).toBeInTheDocument();

    // Speed/ETA-only poll tick: liveStatusByHash changes, liveBadgeByHash is unchanged
    rerender(
      <ResultsVirtuosoView
        isMobile={false}
        sortedResults={sortedResults}
        rowKeys={rowKeys}
        activeRowIndex={null}
        onRowActivate={onRowActivate}
        selectedKeys={selectedKeys}
        allVisibleSelected={false}
        someVisibleSelected={false}
        onToggleSelectAll={onToggleSelectAll}
        onToggleRowSelect={onToggleRowSelect}
        sortField="Seeders"
        sortDirection="desc"
        onSort={onSort}
        copiedAction={null}
        onRowCopy={onRowCopy}
        searchQuery="ubuntu"
        deferredFilter=""
        onInspectDetails={onInspectDetails}
        liveStatusByHash={statusTick2}
        liveBadgeByHash={badgeMap1}
        tableVirtuosoRef={tableVirtuosoRef}
      />
    );

    // MemoizedVirtuosoList bails out completely when liveBadgeByHash is unchanged
    expect(capturedDesktopItemContents).toHaveLength(1);

    // Now badge actually changes -> itemContent updates and renders new badge
    const badgeMap2 = new Map<string, LiveStatusBadge>([
      [
        "abc123",
        {
          label: "Seeding",
          tone: "success",
          title: "Ubuntu — Seeding (100%)",
        },
      ],
    ]);
    rerender(
      <ResultsVirtuosoView
        isMobile={false}
        sortedResults={sortedResults}
        rowKeys={rowKeys}
        activeRowIndex={null}
        onRowActivate={onRowActivate}
        selectedKeys={selectedKeys}
        allVisibleSelected={false}
        someVisibleSelected={false}
        onToggleSelectAll={onToggleSelectAll}
        onToggleRowSelect={onToggleRowSelect}
        sortField="Seeders"
        sortDirection="desc"
        onSort={onSort}
        copiedAction={null}
        onRowCopy={onRowCopy}
        searchQuery="ubuntu"
        deferredFilter=""
        onInspectDetails={onInspectDetails}
        liveStatusByHash={statusTick2}
        liveBadgeByHash={badgeMap2}
        tableVirtuosoRef={tableVirtuosoRef}
      />
    );

    expect(capturedDesktopItemContents).toHaveLength(2);
    expect(capturedDesktopItemContents[1]).not.toBe(
      capturedDesktopItemContents[0]
    );
    expect(screen.getByText("Seeding")).toBeInTheDocument();

    // Mobile path: same bailout guarantee
    rerender(
      <ResultsVirtuosoView
        isMobile={true}
        sortedResults={sortedResults}
        rowKeys={rowKeys}
        activeRowIndex={null}
        onRowActivate={onRowActivate}
        selectedKeys={selectedKeys}
        allVisibleSelected={false}
        someVisibleSelected={false}
        onToggleSelectAll={onToggleSelectAll}
        onToggleRowSelect={onToggleRowSelect}
        sortField="Seeders"
        sortDirection="desc"
        onSort={onSort}
        copiedAction={null}
        onRowCopy={onRowCopy}
        searchQuery="ubuntu"
        deferredFilter=""
        onInspectDetails={onInspectDetails}
        liveStatusByHash={statusTick1}
        liveBadgeByHash={badgeMap2}
        tableVirtuosoRef={tableVirtuosoRef}
      />
    );
    rerender(
      <ResultsVirtuosoView
        isMobile={true}
        sortedResults={sortedResults}
        rowKeys={rowKeys}
        activeRowIndex={null}
        onRowActivate={onRowActivate}
        selectedKeys={selectedKeys}
        allVisibleSelected={false}
        someVisibleSelected={false}
        onToggleSelectAll={onToggleSelectAll}
        onToggleRowSelect={onToggleRowSelect}
        sortField="Seeders"
        sortDirection="desc"
        onSort={onSort}
        copiedAction={null}
        onRowCopy={onRowCopy}
        searchQuery="ubuntu"
        deferredFilter=""
        onInspectDetails={onInspectDetails}
        liveStatusByHash={statusTick2}
        liveBadgeByHash={badgeMap2}
        tableVirtuosoRef={tableVirtuosoRef}
      />
    );
    await waitFor(() => {
      expect(capturedMobileItemContents).toHaveLength(1);
    });
  });

  it("skips ResultsTable re-renders on speed/ETA-only poll ticks when liveBadgeByHash is unchanged", () => {
    capturedDesktopItemContents.length = 0;
    const results = [sampleResult];
    const selectedIndexerFilters: string[] = [];
    const onCopy = vi.fn();
    const onClearIndexerFilters = vi.fn();
    const badgeMap1 = new Map<string, LiveStatusBadge>([
      [
        "abc123",
        {
          label: "Downloading 42%",
          tone: "info",
          title: "Ubuntu — Downloading (42%)",
        },
      ],
    ]);

    const indexerFilter = {
      selectedIndexerFilters,
      onClearIndexerFilters,
    };

    function Harness({
      tick,
      liveBadgeByHash,
    }: {
      tick: number;
      liveBadgeByHash: ReadonlyMap<string, LiveStatusBadge>;
    }) {
      const downloads = useMemo(() => ({ liveBadgeByHash }), [liveBadgeByHash]);
      return (
        <div data-tick={tick}>
          <ResultsTable
            results={results}
            onCopy={onCopy}
            searchQuery="ubuntu"
            indexerFilter={indexerFilter}
            downloads={downloads}
          />
        </div>
      );
    }

    const { rerender } = render(
      <Harness tick={1} liveBadgeByHash={badgeMap1} />
    );
    const rendersAfterMount = capturedDesktopItemContents.length;

    // Parent re-renders on speed/ETA poll ticks while liveBadgeByHash stays identical
    rerender(<Harness tick={2} liveBadgeByHash={badgeMap1} />);
    rerender(<Harness tick={3} liveBadgeByHash={badgeMap1} />);
    expect(capturedDesktopItemContents.length).toBe(rendersAfterMount);

    // State/progress change produces a new liveBadgeByHash -> ResultsTable updates
    const badgeMap2 = new Map<string, LiveStatusBadge>([
      [
        "abc123",
        {
          label: "Seeding",
          tone: "success",
          title: "Ubuntu — Seeding (100%)",
        },
      ],
    ]);
    rerender(<Harness tick={4} liveBadgeByHash={badgeMap2} />);
    expect(capturedDesktopItemContents.length).toBeGreaterThan(
      rendersAfterMount
    );
    expect(screen.getByText("Seeding")).toBeInTheDocument();
  });
});
