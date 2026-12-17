import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Indexer, IndexerSelectionState } from "@/types/indexer";

import { IndexerSelector } from "./IndexerSelector";

const sampleIndexers: Indexer[] = [
  { id: "1337x", site_link: "https://1337x.to", categories: ["Movies", "TV"] },
  { id: "yts", site_link: "https://yts.mx", categories: ["Movies"] },
];

describe("IndexerSelector", () => {
  it("resets searchMode to 'all' when clicking None so Selected (0) is never left active", async () => {
    const user = userEvent.setup();
    const onSelectionChange = vi.fn();
    const selectionState: IndexerSelectionState = {
      searchMode: "selected",
      selectedIndexers: ["1337x"],
    };

    render(
      <IndexerSelector
        indexers={sampleIndexers}
        loading={false}
        error={null}
        selectionState={selectionState}
        onSelectionChange={onSelectionChange}
        onRefetch={vi.fn()}
      />
    );

    await user.click(
      screen.getByRole("button", { name: /expand indexer selection/i })
    );
    await user.click(screen.getByRole("button", { name: /^none$/i }));

    expect(onSelectionChange).toHaveBeenCalledWith({
      searchMode: "all",
      selectedIndexers: [],
    });
  });

  it("calls onRefetch(true) when clicking Refresh and keeps loaded indexers visible on refresh error", async () => {
    const user = userEvent.setup();
    const onRefetch = vi.fn();

    render(
      <IndexerSelector
        indexers={sampleIndexers}
        loading={false}
        error="Temporary Jackett timeout"
        selectionState={{ searchMode: "all", selectedIndexers: [] }}
        onSelectionChange={vi.fn()}
        onRefetch={onRefetch}
      />
    );

    // Indexer count and inline error banner both remain visible
    expect(screen.getByText(/Indexers \(2\)/i)).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Temporary Jackett timeout"
    );

    await user.click(screen.getByRole("button", { name: /refresh indexers/i }));
    expect(onRefetch).toHaveBeenCalledWith(true);
  });
});
