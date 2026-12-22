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

    // Cancelled chip with 0 results is hidden by default behind the 0-results toggle
    expect(screen.queryByTitle("nyaa: cancelled")).not.toBeInTheDocument();
    const toggleZeroBtn = screen.getByRole("button", {
      name: /show 1 with 0 results/i,
    });
    expect(toggleZeroBtn).toHaveAttribute("aria-expanded", "false");
    await user.click(toggleZeroBtn);
    expect(toggleZeroBtn).toHaveAttribute("aria-expanded", "true");
    expect(toggleZeroBtn).toHaveTextContent(/hide 0 results/i);

    // Cancelled chip has no ERR badge and neutral tooltip when expanded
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

  it("sorts matching indexers by result count descending with alphabetical tie-breaker and deduplicates same-indexer mirrors", () => {
    const multiResults: JackettSearchResult[] = [
      {
        ...sampleResults[0]!,
        InfoHash: "a",
        IndexerId: "yts",
        mirrors: [
          { ...sampleResults[0]!, InfoHash: "a", IndexerId: "yts" },
          { ...sampleResults[0]!, InfoHash: "a", IndexerId: "yts" },
          { ...sampleResults[0]!, InfoHash: "a", IndexerId: "torrentgalaxy" },
        ],
      },
      { ...sampleResults[0]!, InfoHash: "b", IndexerId: "1337x" },
      { ...sampleResults[0]!, InfoHash: "c", IndexerId: "1337x" },
      { ...sampleResults[0]!, InfoHash: "d", IndexerId: "1337x" },
      { ...sampleResults[0]!, InfoHash: "e", IndexerId: "nyaa" },
      { ...sampleResults[0]!, InfoHash: "f", IndexerId: "nyaa" },
      { ...sampleResults[0]!, InfoHash: "g", IndexerId: "alpha" },
      { ...sampleResults[0]!, InfoHash: "h", IndexerId: "alpha" },
    ];

    render(
      <IndexerChips
        results={multiResults}
        indexers={sampleIndexers}
        selectedIndexerFilters={[]}
        onToggleFilter={vi.fn()}
        onClearFilters={vi.fn()}
      />
    );

    const group = screen.getByRole("group", { name: /filter by:/i });
    const chipLabels = Array.from(group.querySelectorAll("button")).map((btn) =>
      btn.textContent?.trim()
    );

    // 1337x (3), alpha (2), nyaa (2), torrentgalaxy (1), yts (1 - deduplicated)
    expect(chipLabels).toEqual([
      "1337x3",
      "alpha2",
      "nyaa2",
      "torrentgalaxy1",
      "yts1",
    ]);
  });

  it("hides 0-match indexers by default, keeps selected 0-match indexer visible, toggles cleanly, and uses mobile horizontal scroll with desktop wrap", async () => {
    const user = userEvent.setup();
    const onToggleFilter = vi.fn();
    const statuses: Record<string, IndexerSearchStatus> = {
      "1337x": { indexerId: "1337x", status: "complete", resultCount: 1 },
      emptyA: { indexerId: "emptyA", status: "empty", resultCount: 0 },
      emptyB: { indexerId: "emptyB", status: "empty", resultCount: 0 },
      selectedZero: {
        indexerId: "selectedZero",
        status: "empty",
        resultCount: 0,
      },
    };

    render(
      <IndexerChips
        results={sampleResults}
        indexers={sampleIndexers}
        selectedIndexerFilters={["selectedZero"]}
        onToggleFilter={onToggleFilter}
        onClearFilters={vi.fn()}
        indexerStatuses={statuses}
      />
    );

    const group = screen.getByRole("group", { name: /filter by:/i });
    // Mobile horizontal scroll + fade mask, desktop wrap
    expect(group).toHaveClass(
      "flex-nowrap",
      "overflow-x-auto",
      "scroll-fade-r-mobile",
      "sm:flex-wrap"
    );

    const activeChipBtn = screen.getByRole("button", { name: /^1337x/i });
    expect(activeChipBtn.parentElement).toHaveClass("shrink-0");

    // Selected 0-match indexer stays visible and can be toggled off
    const selectedZeroBtn = screen.getByRole("button", {
      name: /^selectedZero/i,
    });
    expect(selectedZeroBtn).toHaveAttribute("aria-pressed", "true");
    await user.click(selectedZeroBtn);
    expect(onToggleFilter).toHaveBeenCalledWith("selectedZero");

    // Unselected 0-match indexers are hidden by default
    expect(
      screen.queryByRole("button", { name: /^emptyA/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^emptyB/i })
    ).not.toBeInTheDocument();

    // Expand 0-match indexers via toggle while preserving existing chip DOM node identity (stable key={indexerId})
    const toggleBtn = screen.getByRole("button", {
      name: /show 2 with 0 results/i,
    });
    await user.click(toggleBtn);
    expect(
      screen.getByRole("button", { name: /^emptyA/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^emptyB/i })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^1337x/i })).toBe(activeChipBtn);

    // Collapse back
    await user.click(screen.getByRole("button", { name: /hide 0 results/i }));
    expect(
      screen.queryByRole("button", { name: /^emptyA/i })
    ).not.toBeInTheDocument();
  });

  it("keeps pending 0-result indexers visible with searching indicator, sorts after failed and before empty, and collapses once finished as empty or cancelled", async () => {
    const user = userEvent.setup();
    const onToggleFilter = vi.fn();
    const activeStatuses: Record<string, IndexerSearchStatus> = {
      "1337x": { indexerId: "1337x", status: "complete", resultCount: 1 },
      yts: { indexerId: "yts", status: "pending", resultCount: 0 },
      nyaa: { indexerId: "nyaa", status: "pending", resultCount: 0 },
    };

    const { rerender } = render(
      <IndexerChips
        results={sampleResults}
        indexers={sampleIndexers}
        selectedIndexerFilters={[]}
        onToggleFilter={onToggleFilter}
        onClearFilters={vi.fn()}
        indexerStatuses={activeStatuses}
        loading={true}
      />
    );

    // Pending chips stay visible with searching tooltip and screen-reader label
    const ytsChip = screen.getByTitle("yts: searching...");
    expect(ytsChip).toBeInTheDocument();
    const ytsBtn = screen.getByRole("button", { name: /searching\s*yts/i });
    expect(ytsBtn).toHaveAttribute("aria-disabled", "true");
    await user.click(ytsBtn);
    expect(onToggleFilter).not.toHaveBeenCalled();

    // Site link on pending chip remains active
    expect(
      screen.getByRole("link", { name: /visit yts site/i })
    ).toHaveAttribute("href", "https://yts.mx");

    // 0-results toggle stays hidden when all 0-match indexers are pending
    expect(
      screen.queryByRole("button", { name: /with 0 results/i })
    ).not.toBeInTheDocument();

    // When failed, pending, and empty coexist: order is count desc, failed, pending, empty
    const mixedStatuses: Record<string, IndexerSearchStatus> = {
      "1337x": { indexerId: "1337x", status: "complete", resultCount: 1 },
      alphaEmpty: { indexerId: "alphaEmpty", status: "empty", resultCount: 0 },
      betaPending: {
        indexerId: "betaPending",
        status: "pending",
        resultCount: 0,
      },
      zetaFailed: {
        indexerId: "zetaFailed",
        status: "failed",
        resultCount: 0,
        error: "Timeout",
      },
    };
    rerender(
      <IndexerChips
        results={sampleResults}
        indexers={sampleIndexers}
        selectedIndexerFilters={[]}
        onToggleFilter={onToggleFilter}
        onClearFilters={vi.fn()}
        indexerStatuses={mixedStatuses}
        loading={true}
      />
    );

    // Only alphaEmpty counts toward 0-results toggle (not betaPending or zetaFailed)
    const toggleBtn = screen.getByRole("button", {
      name: /show 1 with 0 results/i,
    });
    await user.click(toggleBtn);

    const group = screen.getByRole("group", { name: /filter by:/i });
    const chipIds = Array.from(group.querySelectorAll("button")).map((btn) =>
      btn.textContent?.trim()
    );
    expect(chipIds).toEqual([
      "1337x1",
      "FailedzetaFailedERR",
      "SearchingbetaPending0",
      "alphaEmpty0",
    ]);

    // Collapse 0-results again, then finish betaPending as cancelled -> it collapses behind toggle
    await user.click(screen.getByRole("button", { name: /hide 0 results/i }));
    rerender(
      <IndexerChips
        results={sampleResults}
        indexers={sampleIndexers}
        selectedIndexerFilters={[]}
        onToggleFilter={onToggleFilter}
        onClearFilters={vi.fn()}
        indexerStatuses={{
          ...mixedStatuses,
          betaPending: {
            indexerId: "betaPending",
            status: "cancelled",
            resultCount: 0,
          },
        }}
        loading={false}
      />
    );

    expect(
      screen.queryByTitle("betaPending: cancelled")
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /show 2 with 0 results/i })
    ).toBeInTheDocument();
  });

  it("exposes failed indexer error via aria-describedby and opens a dismissible status popover with Retry action", async () => {
    const user = userEvent.setup();
    const onToggleFilter = vi.fn();
    const onRetryFailed = vi.fn();
    const statuses: Record<string, IndexerSearchStatus> = {
      "1337x": { indexerId: "1337x", status: "complete", resultCount: 1 },
      yts: {
        indexerId: "yts",
        status: "failed",
        resultCount: 0,
        error: "HTTP 503 Cloudflare challenge",
      },
    };

    render(
      <IndexerChips
        results={sampleResults}
        indexers={sampleIndexers}
        selectedIndexerFilters={[]}
        onToggleFilter={onToggleFilter}
        onClearFilters={vi.fn()}
        indexerStatuses={statuses}
        onRetryFailed={onRetryFailed}
        loading={false}
      />
    );

    const failedChipBtn = screen.getByRole("button", { name: /yts/i });
    expect(failedChipBtn).toHaveAttribute("aria-disabled", "true");
    expect(failedChipBtn).not.toBeDisabled();
    expect(failedChipBtn).toHaveAttribute("aria-expanded", "false");
    expect(failedChipBtn.parentElement).not.toHaveAttribute("title");

    const descId = failedChipBtn.getAttribute("aria-describedby");
    expect(descId).toBeTruthy();
    expect(document.getElementById(descId!)).toHaveTextContent(
      "HTTP 503 Cloudflare challenge"
    );

    // Activating the failed chip opens the disclosure popover without toggling filters
    await user.click(failedChipBtn);
    expect(onToggleFilter).not.toHaveBeenCalled();
    expect(failedChipBtn).toHaveAttribute("aria-expanded", "true");

    const dialog = screen.getByRole("dialog", { name: "yts failed" });
    expect(dialog).toHaveTextContent("HTTP 503 Cloudflare challenge");

    // Escape closes popover and restores focus to the failed chip
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("dialog", { name: "yts failed" })
    ).not.toBeInTheDocument();
    expect(document.activeElement).toBe(failedChipBtn);

    // Reopen and click Retry yts
    await user.click(failedChipBtn);
    await user.click(screen.getByRole("button", { name: "Retry yts" }));
    expect(onRetryFailed).toHaveBeenCalledWith(["yts"]);
    expect(
      screen.queryByRole("dialog", { name: "yts failed" })
    ).not.toBeInTheDocument();
  });
});
