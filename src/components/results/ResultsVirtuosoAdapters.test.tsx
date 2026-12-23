import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { MobileCardAdapter } from "./ResultsMobileVirtuosoList";
import {
  DesktopRowAdapter,
  ResultsTableHeaderAdapter,
  RowInteractionProvider,
} from "./ResultsVirtuosoAdapters";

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
      activeRowIndex: 0,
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
});
