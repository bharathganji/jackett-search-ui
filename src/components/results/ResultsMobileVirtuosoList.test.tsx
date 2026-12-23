import { type ReactNode, createRef } from "react";

import { render, screen } from "@testing-library/react";
import type { VirtuosoHandle } from "react-virtuoso";
import { describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  MobileCardAdapter,
  ResultsMobileVirtuosoList,
} from "./ResultsMobileVirtuosoList";
import { RowInteractionContext } from "./rowInteractionContext";

vi.mock("react-virtuoso", () => ({
  Virtuoso: ({
    data,
    itemContent,
  }: {
    data: JackettSearchResult[];
    itemContent: (index: number, item: JackettSearchResult) => ReactNode;
  }) => (
    <div data-testid="mock-mobile-virtuoso">
      {data.map((item, idx) => (
        <div key={idx}>{itemContent(idx, item)}</div>
      ))}
    </div>
  ),
}));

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

describe("ResultsMobileVirtuosoList", () => {
  it("renders mobile cards through Virtuoso and reflects selection from RowInteractionContext", () => {
    render(
      <RowInteractionContext.Provider
        value={{
          activeRowIndex: 0,
          selectedKeys: new Set(["row-1"]),
          copiedAction: null,
          allVisibleSelected: true,
          someVisibleSelected: false,
        }}
      >
        <ResultsMobileVirtuosoList
          mobileVirtuosoRef={createRef<VirtuosoHandle | null>()}
          sortedResults={[sampleResult]}
          rowKeys={["row-1"]}
          handleAtTopStateChange={vi.fn()}
          computeItemKey={(_, r) => r.InfoHash ?? r.Title}
          onRowCopy={vi.fn()}
          searchQuery="Dune"
          deferredFilter=""
          onToggleRowSelect={vi.fn()}
          onInspectDetails={vi.fn()}
          resolveLiveStatus={() => null}
          bestMatchProfile={null}
        />
      </RowInteractionContext.Provider>
    );

    expect(screen.getByTestId("mock-mobile-virtuoso")).toBeInTheDocument();
    expect(screen.getByRole("checkbox")).toBeChecked();
  });

  it("renders MobileCardAdapter independently with default unselected state", () => {
    render(
      <MobileCardAdapter
        result={sampleResult}
        rowIndex={0}
        rowId="row-2"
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
    );

    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });
});
