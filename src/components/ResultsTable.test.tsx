import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { ResultsTable } from "./ResultsTable";

// Mock react-virtuoso so all rows render synchronously in jsdom
vi.mock("react-virtuoso", () => ({
  Virtuoso: ({
    data,
    itemContent,
  }: {
    data: JackettSearchResult[];
    itemContent: (index: number, item: JackettSearchResult) => React.ReactNode;
  }) => (
    <div data-testid="virtuoso-list">
      {data.map((item, idx) => (
        <div key={item.InfoHash || idx}>{itemContent(idx, item)}</div>
      ))}
    </div>
  ),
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
});
