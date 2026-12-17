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
  it("renders native button filter chips with aria-pressed and sibling 24x24px external site button", async () => {
    const user = userEvent.setup();
    const onToggleFilter = vi.fn();
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    const { rerender } = render(
      <IndexerChips
        results={sampleResults}
        indexers={sampleIndexers}
        selectedIndexerFilters={[]}
        onToggleFilter={onToggleFilter}
        onClearFilters={vi.fn()}
      />
    );

    const chipButton = screen.getByRole("button", { name: /^1337x/i });
    const siteButton = screen.getByRole("button", {
      name: /visit 1337x site/i,
    });

    expect(chipButton.tagName).toBe("BUTTON");
    expect(chipButton).toHaveAttribute("aria-pressed", "false");
    expect(chipButton.contains(siteButton)).toBe(false);
    expect(siteButton).toHaveClass("min-h-6", "min-w-6");

    // Keyboard activation toggles filter
    chipButton.focus();
    await user.keyboard(" ");
    expect(onToggleFilter).toHaveBeenCalledWith("1337x");

    // External site button opens URL without toggling filter
    await user.click(siteButton);
    expect(openSpy).toHaveBeenCalledWith(
      "https://1337x.to",
      "_blank",
      "noopener,noreferrer"
    );
    expect(onToggleFilter).toHaveBeenCalledTimes(1);

    // Filtered state exposes aria-pressed="true"
    rerender(
      <IndexerChips
        results={sampleResults}
        indexers={sampleIndexers}
        selectedIndexerFilters={["1337x"]}
        onToggleFilter={onToggleFilter}
        onClearFilters={vi.fn()}
      />
    );
    expect(screen.getByRole("button", { name: /^1337x/i })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    openSpy.mockRestore();
  });

  it("preserves per-indexer health badges and Retry failed button", async () => {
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
    };

    render(
      <IndexerChips
        results={sampleResults}
        indexers={sampleIndexers}
        selectedIndexerFilters={[]}
        onToggleFilter={vi.fn()}
        onClearFilters={vi.fn()}
        indexerStatuses={statuses}
        onRetryFailed={onRetryFailed}
      />
    );

    expect(screen.getByText("ERR")).toBeInTheDocument();
    const retryBtn = screen.getByRole("button", {
      name: /retry failed \(1\)/i,
    });
    await user.click(retryBtn);
    expect(onRetryFailed).toHaveBeenCalledWith(["yts"]);
  });
});
