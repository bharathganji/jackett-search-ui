import { Profiler, useContext } from "react";

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { MobileCardAdapter } from "./ResultsMobileVirtuosoList";
import {
  DesktopRowAdapter,
  ResultsTableHeaderAdapter,
  RowInteractionProvider,
} from "./ResultsVirtuosoAdapters";
import { ActiveRowIndexContext } from "./rowInteractionContext";

const sampleResult: JackettSearchResult = {
  Title: "Dune.Part.Two.2024.1080p.WEB-DL.x264-GRP",
  IndexerId: "trackera",
  Size: 4 * 1024 ** 3,
  Seeders: 42,
  Leechers: 10,
  MagnetUri: "magnet:?xt=urn:btih:1111111111111111111111111111111111111111",
  Link: "",
  InfoHash: "1111111111111111111111111111111111111111",
  Year: 2024,
  Details: "",
};

describe("ResultsVirtuosoAdapters", () => {
  it("reads selection and copied state from RowInteractionContext for desktop, mobile, and header adapters", () => {
    const contextValue = {
      selectedKeys: new Set(["row-1"]),
      copiedAction: { id: "row-1", type: "magnet" as const },
      allVisibleSelected: true,
      someVisibleSelected: false,
    };

    render(
      <RowInteractionProvider value={contextValue}>
        <table>
          <thead>
            <ResultsTableHeaderAdapter
              sortField="Seeders"
              sortDirection="desc"
              onSort={vi.fn()}
              onToggleSelectAll={vi.fn()}
            />
          </thead>
          <tbody>
            <tr>
              <DesktopRowAdapter
                result={sampleResult}
                rowIndex={0}
                rowId="row-1"
                onCopy={vi.fn()}
                searchQuery="Dune"
                filterQuery=""
                onToggleSelect={vi.fn()}
                isSaved={false}
                onInspectDetails={vi.fn()}
                isSendingToClient={false}
                isSentToClient={false}
                liveStatus={null}
                rowDensity="comfortable"
                isNew={false}
                bestMatchProfile={null}
              />
            </tr>
          </tbody>
        </table>
        <MobileCardAdapter
          result={sampleResult}
          rowIndex={0}
          rowId="row-1"
          onCopy={vi.fn()}
          searchQuery="Dune"
          filterQuery=""
          onToggleSelect={vi.fn()}
          isSaved={false}
          onInspectDetails={vi.fn()}
          isSendingToClient={false}
          isSentToClient={false}
          liveStatus={null}
          isNew={false}
          bestMatchProfile={null}
        />
      </RowInteractionProvider>
    );

    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes.every((cb) => (cb as HTMLInputElement).checked)).toBe(
      true
    );
  });

  it("does not re-render DesktopRowAdapter, MobileCardAdapter, or ResultsTableHeaderAdapter when activeRowIndex changes", () => {
    const contextValue = {
      selectedKeys: new Set<string>(),
      copiedAction: null,
      allVisibleSelected: false,
      someVisibleSelected: false,
    };
    const onSort = vi.fn();
    const onToggleSelectAll = vi.fn();
    const onCopy = vi.fn();
    const onToggleSelect = vi.fn();
    const onInspectDetails = vi.fn();

    let headerRenders = 0;
    let desktopRenders = 0;
    let mobileRenders = 0;

    function ActiveRowProbe() {
      const activeRowIndex = useContext(ActiveRowIndexContext);
      return (
        <span data-testid="active-row-probe">{String(activeRowIndex)}</span>
      );
    }

    const staticChildren = (
      <>
        <ActiveRowProbe />
        <table>
          <thead>
            <Profiler
              id="header"
              onRender={() => {
                headerRenders += 1;
              }}
            >
              <ResultsTableHeaderAdapter
                sortField="Seeders"
                sortDirection="desc"
                onSort={onSort}
                onToggleSelectAll={onToggleSelectAll}
              />
            </Profiler>
          </thead>
          <tbody>
            <tr>
              <Profiler
                id="desktop"
                onRender={() => {
                  desktopRenders += 1;
                }}
              >
                <DesktopRowAdapter
                  result={sampleResult}
                  rowIndex={0}
                  rowId="row-1"
                  onCopy={onCopy}
                  searchQuery="Dune"
                  filterQuery=""
                  onToggleSelect={onToggleSelect}
                  isSaved={false}
                  onInspectDetails={onInspectDetails}
                  isSendingToClient={false}
                  isSentToClient={false}
                  liveStatus={null}
                  rowDensity="comfortable"
                  isNew={false}
                  bestMatchProfile={null}
                />
              </Profiler>
            </tr>
          </tbody>
        </table>
        <Profiler
          id="mobile"
          onRender={() => {
            mobileRenders += 1;
          }}
        >
          <MobileCardAdapter
            result={sampleResult}
            rowIndex={0}
            rowId="row-1"
            onCopy={onCopy}
            searchQuery="Dune"
            filterQuery=""
            onToggleSelect={onToggleSelect}
            isSaved={false}
            onInspectDetails={onInspectDetails}
            isSendingToClient={false}
            isSentToClient={false}
            liveStatus={null}
            isNew={false}
            bestMatchProfile={null}
          />
        </Profiler>
      </>
    );

    const tree = (activeRowIndex: number | null) => (
      <RowInteractionProvider value={contextValue}>
        <ActiveRowIndexContext.Provider value={activeRowIndex}>
          {staticChildren}
        </ActiveRowIndexContext.Provider>
      </RowInteractionProvider>
    );

    const { rerender } = render(tree(0));
    expect(screen.getByTestId("active-row-probe")).toHaveTextContent("0");
    expect(headerRenders).toBe(1);
    expect(desktopRenders).toBe(1);
    expect(mobileRenders).toBe(1);

    rerender(tree(1));
    expect(screen.getByTestId("active-row-probe")).toHaveTextContent("1");
    rerender(tree(2));
    expect(screen.getByTestId("active-row-probe")).toHaveTextContent("2");
    rerender(tree(null));
    expect(screen.getByTestId("active-row-probe")).toHaveTextContent("null");

    expect(headerRenders).toBe(1);
    expect(desktopRenders).toBe(1);
    expect(mobileRenders).toBe(1);
  });
});
