import { act, fireEvent, render, screen } from "@testing-library/react";
import type * as ReactVirtuosoModule from "react-virtuoso";
import { VirtuosoMockContext } from "react-virtuoso";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { ResultsTable } from "./ResultsTable";
import type * as ResultsFacetToolbarModule from "./results/ResultsFacetToolbar";
import type * as ResultsTableRowModule from "./results/ResultsTableRow";
import type * as ResultsToolbarHeaderModule from "./results/ResultsToolbarHeader";

const counters = vi.hoisted(() => ({
  headerRenders: 0,
  facetRenders: 0,
  rowCommits: 0,
  itemContentCalls: 0,
  tableContextRefs: new Set<unknown>(),
}));

vi.mock("./results/ResultsToolbarHeader", async () => {
  const React = await import("react");
  const actual = await vi.importActual<typeof ResultsToolbarHeaderModule>(
    "./results/ResultsToolbarHeader"
  );
  const Inner = actual.ResultsToolbarHeader;
  return {
    ...actual,
    ResultsToolbarHeader: React.memo(function InstrumentedResultsToolbarHeader(
      props: React.ComponentProps<typeof Inner>
    ) {
      counters.headerRenders += 1;
      return React.createElement(Inner, props);
    }),
  };
});

vi.mock("./results/ResultsFacetToolbar", async () => {
  const React = await import("react");
  const actual = await vi.importActual<typeof ResultsFacetToolbarModule>(
    "./results/ResultsFacetToolbar"
  );
  const Inner = actual.ResultsFacetToolbar;
  return {
    ...actual,
    ResultsFacetToolbar: React.memo(function InstrumentedResultsFacetToolbar(
      props: React.ComponentProps<typeof Inner>
    ) {
      counters.facetRenders += 1;
      return React.createElement(Inner, props);
    }),
  };
});

vi.mock("./results/ResultsTableRow", async () => {
  const React = await import("react");
  const actual = await vi.importActual<typeof ResultsTableRowModule>(
    "./results/ResultsTableRow"
  );
  const Inner = actual.ResultsTableRow;
  return {
    ...actual,
    ResultsTableRow: React.memo(function InstrumentedResultsTableRow(
      props: React.ComponentProps<typeof Inner>
    ) {
      counters.rowCommits += 1;
      return React.createElement(Inner, props);
    }),
  };
});

vi.mock("react-virtuoso", async () => {
  const React = await import("react");
  const actual =
    await vi.importActual<typeof ReactVirtuosoModule>("react-virtuoso");
  const RealTableVirtuoso = actual.TableVirtuoso;
  return {
    ...actual,
    TableVirtuoso: React.forwardRef(function InstrumentedTableVirtuoso(
      props: React.ComponentProps<typeof RealTableVirtuoso>,
      ref: React.Ref<unknown>
    ) {
      if (props.context) {
        counters.tableContextRefs.add(props.context);
      }
      const origItemContent = props.itemContent;
      const wrappedItemContent = React.useMemo(
        () =>
          origItemContent
            ? (index: number, data: unknown, context: unknown) => {
                counters.itemContentCalls += 1;
                return origItemContent(index, data, context);
              }
            : undefined,
        [origItemContent]
      );
      return React.createElement(RealTableVirtuoso, {
        ...props,
        ref: ref as never,
        ...(wrappedItemContent ? { itemContent: wrappedItemContent } : {}),
      });
    }),
  };
});

function buildResults(count: number): JackettSearchResult[] {
  return Array.from({ length: count }, (_, i) => ({
    Title: `Ubuntu Release ${i + 1} 1080p x264`,
    IndexerId: `tracker-${i % 3}`,
    Size: (i + 1) * 1024 * 1024 * 100,
    Seeders: count - i,
    Leechers: 2,
    Year: 2024,
    CategoryDesc: "Software/Linux",
    InfoHash: `hash-${i + 1}`,
    Link: `https://example.com/${i + 1}.torrent`,
    MagnetUri: `magnet:?xt=urn:btih:hash-${i + 1}`,
    Details: `https://example.com/details/${i + 1}`,
  }));
}

describe("ResultsTable render-count performance regression", () => {
  const results = buildResults(200);

  beforeEach(() => {
    vi.useFakeTimers();
    counters.headerRenders = 0;
    counters.facetRenders = 0;
    counters.rowCommits = 0;
    counters.itemContentCalls = 0;
    counters.tableContextRefs.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("avoids toolbar renders, tableContext churn, and itemContent fan-out across j navigation, checkbox toggles, and magnet copy", () => {
    const onCopy = vi.fn();
    const onClearIndexerFilters = vi.fn();
    const emptyFilters: string[] = [];

    render(
      <VirtuosoMockContext.Provider
        value={{ viewportHeight: 1200, itemHeight: 48 }}
      >
        <ResultsTable
          results={results}
          onCopy={onCopy}
          searchQuery="ubuntu"
          indexerFilter={{
            selectedIndexerFilters: emptyFilters,
            onClearIndexerFilters,
          }}
        />
      </VirtuosoMockContext.Provider>
    );

    // Flush any initial mount effects
    act(() => {
      vi.advanceTimersByTime(0);
    });

    const resetCounters = () => {
      counters.headerRenders = 0;
      counters.facetRenders = 0;
      counters.rowCommits = 0;
      counters.itemContentCalls = 0;
    };
    const initialContextCount = counters.tableContextRefs.size;

    // 1. 10 `j` navigation steps -> 0 toolbar renders, 0 tableContext changes, 0 itemContent calls
    resetCounters();
    for (let i = 0; i < 10; i++) {
      act(() => {
        fireEvent.keyDown(document, { key: "j" });
      });
    }
    expect(counters.headerRenders).toBe(0);
    expect(counters.facetRenders).toBe(0);
    expect(counters.tableContextRefs.size).toBe(initialContextCount);
    expect(counters.itemContentCalls).toBe(0);

    // 2. 10 single-row checkbox toggles -> 0 toolbar renders, 0 tableContext changes, 0 itemContent calls, <= 10 row commits
    const checkboxes = screen.getAllByRole("checkbox", {
      name: /select Ubuntu Release/i,
    });
    expect(checkboxes.length).toBeGreaterThanOrEqual(10);

    resetCounters();
    for (let i = 0; i < 10; i++) {
      act(() => {
        fireEvent.click(checkboxes[i]!);
      });
    }
    expect(counters.headerRenders).toBe(0);
    expect(counters.facetRenders).toBe(0);
    expect(counters.tableContextRefs.size).toBe(initialContextCount);
    expect(counters.itemContentCalls).toBe(0);
    expect(counters.rowCommits).toBeLessThanOrEqual(10);

    // 3. 1 magnet copy (`c` + 1400ms timer reset) -> 0 toolbar renders, 0 itemContent calls, 2 row commits on copied row
    resetCounters();
    act(() => {
      fireEvent.keyDown(document, { key: "c" });
    });
    expect(onCopy).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(1450);
    });
    expect(counters.headerRenders).toBe(0);
    expect(counters.facetRenders).toBe(0);
    expect(counters.tableContextRefs.size).toBe(initialContextCount);
    expect(counters.itemContentCalls).toBe(0);
    expect(counters.rowCommits).toBe(2);
  });

  it("avoids ResultsFacetToolbar re-renders across rapid streaming batches and unchanged facet options", () => {
    const onCopy = vi.fn();
    const onClearIndexerFilters = vi.fn();
    const emptyFilters: string[] = [];

    const batch1 = buildResults(10);
    const batch2 = buildResults(25);
    const batch3 = buildResults(50);

    const { rerender } = render(
      <VirtuosoMockContext.Provider
        value={{ viewportHeight: 1200, itemHeight: 48 }}
      >
        <ResultsTable
          results={batch1}
          onCopy={onCopy}
          searchQuery="ubuntu"
          isStreaming={true}
          indexerFilter={{
            selectedIndexerFilters: emptyFilters,
            onClearIndexerFilters,
          }}
        />
      </VirtuosoMockContext.Provider>
    );

    act(() => {
      vi.advanceTimersByTime(0);
    });

    counters.facetRenders = 0;

    // Rapid streaming batches within the 250ms throttle window should not re-render ResultsFacetToolbar
    rerender(
      <VirtuosoMockContext.Provider
        value={{ viewportHeight: 1200, itemHeight: 48 }}
      >
        <ResultsTable
          results={batch2}
          onCopy={onCopy}
          searchQuery="ubuntu"
          isStreaming={true}
          indexerFilter={{
            selectedIndexerFilters: emptyFilters,
            onClearIndexerFilters,
          }}
        />
      </VirtuosoMockContext.Provider>
    );
    rerender(
      <VirtuosoMockContext.Provider
        value={{ viewportHeight: 1200, itemHeight: 48 }}
      >
        <ResultsTable
          results={batch3}
          onCopy={onCopy}
          searchQuery="ubuntu"
          isStreaming={true}
          indexerFilter={{
            selectedIndexerFilters: emptyFilters,
            onClearIndexerFilters,
          }}
        />
      </VirtuosoMockContext.Provider>
    );

    expect(counters.facetRenders).toBe(0);

    // Advance past the 250ms throttle window: facet options are unchanged (same year/metadata),
    // though facetCounts updates. Now test non-streaming batch with identical facet options
    // and identical counts by keeping the same result count with a new array reference.
    act(() => {
      vi.advanceTimersByTime(300);
    });
    counters.facetRenders = 0;

    rerender(
      <VirtuosoMockContext.Provider
        value={{ viewportHeight: 1200, itemHeight: 48 }}
      >
        <ResultsTable
          results={[...batch3]}
          onCopy={onCopy}
          searchQuery="ubuntu"
          isStreaming={true}
          indexerFilter={{
            selectedIndexerFilters: emptyFilters,
            onClearIndexerFilters,
          }}
        />
      </VirtuosoMockContext.Provider>
    );
    expect(counters.facetRenders).toBe(0);
  });
});
