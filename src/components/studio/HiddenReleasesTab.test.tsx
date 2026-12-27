import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { HiddenReleaseEntry } from "@/hooks/useHiddenReleases";
import { getResultKey } from "@/lib/resultNormalizer";
import type { JackettSearchResult } from "@/types/search";

import { HiddenReleasesTab } from "./HiddenReleasesTab";

function makeResult(
  overrides: Partial<JackettSearchResult> = {}
): JackettSearchResult {
  return {
    Title: "Dune Part Two 2160p",
    IndexerId: "IndexerA",
    Size: 10_000_000_000,
    Seeders: 50,
    Leechers: 5,
    CategoryDesc: "Movies/UHD",
    PublishDate: "2025-01-01T00:00:00Z",
    Link: "https://example.test/dune-1",
    InfoHash: null,
    Year: 2024,
    Details: "https://example.test/dune-1",
    ...overrides,
  };
}

function makeHidden(
  key: string,
  title: string,
  hiddenAt = "2025-03-10T12:00:00Z"
): HiddenReleaseEntry {
  return { key, title, hiddenAt };
}

describe("HiddenReleasesTab", () => {
  it("renders empty state when no hidden releases exist", () => {
    render(
      <HiddenReleasesTab
        hiddenReleases={[]}
        currentResults={[]}
        onUnhideKeys={vi.fn()}
        onClearAllHidden={vi.fn()}
      />
    );

    expect(screen.getByText("No hidden releases stored.")).toBeInTheDocument();
    expect(screen.getByText("Showing 0 of 0 hidden")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /This search only/i })
    ).not.toBeInTheDocument();
  });

  it("filters by thisSearchOnly and title search, handles invalid dates, and unhides single/current/all", () => {
    const currentResult = makeResult();
    const currentKey = getResultKey(currentResult);
    const hiddenReleases: HiddenReleaseEntry[] = [
      makeHidden(currentKey, "Dune Part Two 2160p", "2025-03-10T12:00:00Z"),
      makeHidden("other-key", "Oppenheimer 1080p", "not-a-valid-date"),
    ];

    const onUnhideKeys = vi.fn();
    const onClearAllHidden = vi.fn();

    render(
      <HiddenReleasesTab
        hiddenReleases={hiddenReleases}
        currentResults={[currentResult]}
        onUnhideKeys={onUnhideKeys}
        onClearAllHidden={onClearAllHidden}
      />
    );

    // Defaults to "thisSearchOnly" when currentResults is non-empty
    expect(screen.getByText("Showing 1 of 2 hidden")).toBeInTheDocument();
    expect(screen.getByText("Dune Part Two 2160p")).toBeInTheDocument();
    expect(screen.queryByText("Oppenheimer 1080p")).not.toBeInTheDocument();

    // Unhide single row
    fireEvent.click(
      screen.getByRole("button", { name: "Unhide Dune Part Two 2160p" })
    );
    expect(onUnhideKeys).toHaveBeenCalledWith([currentKey]);

    // Restore current search
    fireEvent.click(
      screen.getByRole("button", { name: /Restore current search \(1\)/i })
    );
    expect(onUnhideKeys).toHaveBeenLastCalledWith([currentKey]);

    // Toggle off "This search only" to show all items (including invalid date fallback)
    const toggleBtn = screen.getByRole("button", {
      name: /This search only \(1\)/i,
    });
    expect(toggleBtn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("Showing 2 of 2 hidden")).toBeInTheDocument();
    expect(screen.getByText("Oppenheimer 1080p")).toBeInTheDocument();
    expect(screen.getByText("Hidden not-a-valid-date")).toBeInTheDocument();

    // Filter by title text to zero matches
    const searchInput = screen.getByLabelText("Search hidden releases");
    fireEvent.change(searchInput, { target: { value: "nonexistent" } });
    expect(
      screen.getByText("No hidden releases match your current filter.")
    ).toBeInTheDocument();

    // Clear filter to verify matching search
    fireEvent.change(searchInput, { target: { value: "oppen" } });
    expect(screen.getByText("Showing 1 of 2 hidden")).toBeInTheDocument();
    expect(screen.getByText("Oppenheimer 1080p")).toBeInTheDocument();

    // Inline clear-all confirmation
    fireEvent.click(screen.getByRole("button", { name: /Clear all/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /Confirm clear all \(2\)/i })
    );
    expect(onClearAllHidden).toHaveBeenCalledTimes(1);
  });
});
