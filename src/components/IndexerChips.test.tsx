import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Indexer } from "@/types/indexer";
import type { IndexerSearchStatus, JackettSearchResult } from "@/types/search";

import { IndexerChips } from "./IndexerChips";

const sampleResults: JackettSearchResult[] = [
  {
    Title: "Ubuntu 24.04",
    Link: "magnet:?xt=urn:btih:1",
    InfoHash: "1",
    Seeders: 100,
    Leechers: 5,
    Size: 1000,
    IndexerId: "1337x",
    Year: 2024,
    Details: "https://1337x.to/1",
  },
];

const sampleIndexers: Indexer[] = [
  { id: "1337x", site_link: "https://1337x.to" },
  { id: "yts", site_link: "https://yts.mx" },
];

describe("IndexerChips", () => {
  it("renders grouped filter chips with aria-pressed and semantic sibling external site links", async () => {
    const user = userEvent.setup();
    const onToggleFilter = vi.fn();
    const onClearFilters = vi.fn();

    const { rerender } = render(
      <IndexerChips
        results={sampleResults}
        indexers={sampleIndexers}
        selectedIndexerFilters={[]}
        onToggleFilter={onToggleFilter}
        onClearFilters={onClearFilters}
      />
    );

    const group = screen.getByRole("group", { name: /filter by:/i });
    expect(group).toBeInTheDocument();

    const chipButton = screen.getByRole("button", { name: /^1337x/i });
    const siteLink = screen.getByRole("link", {
      name: /visit 1337x site/i,
    });

    expect(chipButton.tagName).toBe("BUTTON");
    expect(chipButton).toHaveAttribute("aria-pressed", "false");
    expect(siteLink.tagName).toBe("A");
    expect(siteLink).toHaveAttribute("href", "https://1337x.to");
    expect(siteLink).toHaveAttribute("target", "_blank");
    expect(siteLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(chipButton.contains(siteLink)).toBe(false);
    expect(siteLink).toHaveClass("min-h-6", "min-w-6");

    // Keyboard activation toggles filter
    chipButton.focus();
    await user.keyboard(" ");
    expect(onToggleFilter).toHaveBeenCalledWith("1337x");

    // Filtered state exposes aria-pressed="true" and Reset Filters restores focus to first chip
    rerender(
      <IndexerChips
        results={sampleResults}
        indexers={sampleIndexers}
        selectedIndexerFilters={["1337x"]}
        onToggleFilter={onToggleFilter}
        onClearFilters={onClearFilters}
      />
    );
    expect(screen.getByRole("button", { name: /^1337x/i })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    const resetBtn = screen.getByRole("button", { name: /reset filters/i });
    await user.click(resetBtn);
    expect(onClearFilters).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: /^1337x/i })
    );
  });

  it("hides Retry failed while loading is true, shows it when loading is false, and renders cancelled chips neutrally", async () => {
    const user = userEvent.setup();
    const onRetryFailed = vi.fn();
    const statuses: Record<string, IndexerSearchStatus> = {
      "1337x": { indexerId: "1337x", status: "complete", resultCount: 1 },
      yts: {
        indexerId: "yts",
        status: "failed",
        resultCount: 0,
        error: "Timeout",
      },
      nyaa: {
        indexerId: "nyaa",
        status: "cancelled",
        resultCount: 0,
      },
    };

    const { rerender } = render(
      <IndexerChips
        results={sampleResults}
        indexers={sampleIndexers}
        selectedIndexerFilters={[]}
        onToggleFilter={vi.fn()}
        onClearFilters={vi.fn()}
        indexerStatuses={statuses}
        onRetryFailed={onRetryFailed}
        loading={true}
      />
    );

    // Hidden mid-stream
    expect(
      screen.queryByRole("button", { name: /retry failed/i })
    ).not.toBeInTheDocument();

    // Cancelled chip has no ERR badge and neutral tooltip
    expect(screen.getByTitle("nyaa: cancelled")).toBeInTheDocument();

    // Visible once stream stops
    rerender(
      <IndexerChips
        results={sampleResults}
        indexers={sampleIndexers}
        selectedIndexerFilters={[]}
        onToggleFilter={vi.fn()}
        onClearFilters={vi.fn()}
        indexerStatuses={statuses}
        onRetryFailed={onRetryFailed}
        loading={false}
      />
    );

    expect(screen.getByText("ERR")).toBeInTheDocument();
    const retryBtn = screen.getByRole("button", {
      name: /retry failed \(1\)/i,
    });
    await user.click(retryBtn);
    // Cancelled indexer must NOT be included in Retry failed
    expect(onRetryFailed).toHaveBeenCalledWith(["yts"]);
  });
});
