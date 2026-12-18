import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SearchSuggestions } from "./SearchSuggestions";

describe("SearchSuggestions", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("renders Tip with h2 heading and Ctrl+K/Cmd+K hint without any Trending Topics or popular terms", () => {
    const onSuggestionClick = vi.fn();

    render(<SearchSuggestions onSuggestionClick={onSuggestionClick} />);

    expect(
      screen.getByRole("heading", { level: 2, name: /tip/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /trending topics/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Ubuntu" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Batman" })
    ).not.toBeInTheDocument();

    // Shortcut tip advertises Ctrl+K / Cmd+K instead of bare /
    expect(screen.getByText("Ctrl+K")).toBeInTheDocument();
    expect(screen.getByText("Cmd+K")).toBeInTheDocument();
  });

  it("renders Recent Activity chips with sibling labeled remove buttons that do not trigger search and restore focus", async () => {
    localStorage.setItem(
      "jackett-recent-searches",
      JSON.stringify(["Debian ISO", "Arch Linux"])
    );
    const user = userEvent.setup();
    const onSuggestionClick = vi.fn();

    render(
      <div>
        <input aria-label="Search torrents" />
        <SearchSuggestions onSuggestionClick={onSuggestionClick} />
      </div>
    );

    expect(
      screen.getByRole("heading", { level: 2, name: /recent activity/i })
    ).toBeInTheDocument();

    const searchBtn = screen.getByRole("button", { name: "Debian ISO" });
    const removeBtn = screen.getByRole("button", {
      name: /remove debian iso from recent searches/i,
    });

    // Sibling buttons (not nested) and focus-visible reveal classes
    expect(searchBtn.contains(removeBtn)).toBe(false);
    expect(removeBtn).toHaveClass("lg:group-focus-within:opacity-100");
    expect(removeBtn).toHaveClass("lg:focus-visible:opacity-100");
    expect(removeBtn).toHaveClass("min-h-6", "min-w-6");

    await user.click(removeBtn);
    expect(onSuggestionClick).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("button", { name: "Debian ISO" })
    ).not.toBeInTheDocument();

    // Keyboard activation of remaining recent chip triggers search
    const archBtn = screen.getByRole("button", { name: "Arch Linux" });
    archBtn.focus();
    await user.keyboard("{Enter}");
    expect(onSuggestionClick).toHaveBeenCalledWith("Arch Linux");

    // Removing the last recent chip removes the Recent Activity section cleanly
    await user.click(
      screen.getByRole("button", {
        name: /remove arch linux from recent searches/i,
      })
    );
    expect(
      screen.queryByRole("heading", { level: 2, name: /recent activity/i })
    ).not.toBeInTheDocument();
  });

  it("renders structured recent entries with scope badges, replays full scope, promotes via Save search, and formats blank-q saved cards", async () => {
    const structuredEntry = {
      query: "",
      structured: {
        searchType: "tvsearch" as const,
        imdbId: "tt0903747",
        tmdbId: "",
        tvdbId: "",
        season: "5",
        ep: "16",
        year: "",
      },
      categories: [5040],
      indexers: ["1337x"],
    };
    localStorage.setItem(
      "jackett-recent-searches",
      JSON.stringify([structuredEntry])
    );

    const user = userEvent.setup();
    const onReplayRecentSearch = vi.fn();
    const onSaveRecentSearch = vi.fn();
    const onApplySavedSearch = vi.fn();

    render(
      <SearchSuggestions
        onSuggestionClick={vi.fn()}
        onReplayRecentSearch={onReplayRecentSearch}
        onSaveRecentSearch={onSaveRecentSearch}
        onApplySavedSearch={onApplySavedSearch}
        savedSearches={[
          {
            id: "s-1",
            name: "Breaking Bad S05",
            createdAt: Date.now(),
            state: {
              q: "",
              indexers: [],
              categories: [5040],
              fi: [],
              f: "",
              sort: "Seeders",
              dir: "desc",
              structured: structuredEntry.structured,
              facets: {
                hideDead: false,
                hideInClient: false,
                minSeeders: null,
                sizePreset: null,
                minGB: null,
                maxGB: null,
                qualities: [],
                codecs: [],
                sources: [],
                hdr: [],
                audio: [],
                seasons: [],
                tvMode: null,
                releaseGroups: [],
                trackerType: null,
                publishAge: null,
                year: null,
                freeleechOnly: false,
              },
            },
          },
        ]}
      />
    );

    // Saved card renders structured summary without blank "Query:" label
    expect(screen.queryByText(/^Query:/)).not.toBeInTheDocument();
    expect(
      screen.getAllByText("TV · tt0903747 · S05E16").length
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("1 indexer")).toBeInTheDocument();

    // Promote recent entry via Save search button
    await user.click(
      screen.getByRole("button", {
        name: /save search tv · tt0903747 · s05e16/i,
      })
    );
    expect(onSaveRecentSearch).toHaveBeenCalledWith(
      expect.objectContaining({
        query: "",
        categories: [5040],
        indexers: ["1337x"],
      })
    );

    // Replay full scope
    await user.click(
      screen.getByRole("button", { name: /^tv · tt0903747 · s05e16/i })
    );
    expect(onReplayRecentSearch).toHaveBeenCalledWith(
      expect.objectContaining({
        query: "",
        structured: expect.objectContaining({ imdbId: "tt0903747" }),
      })
    );
  });

  it("renders Browse Latest Releases category shelf and invokes onBrowseLatest", async () => {
    const user = userEvent.setup();
    const onBrowseLatest = vi.fn();

    render(
      <SearchSuggestions
        onSuggestionClick={vi.fn()}
        onBrowseLatest={onBrowseLatest}
      />
    );

    expect(
      screen.getByRole("heading", { level: 2, name: /browse latest releases/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /movies/i }));
    expect(onBrowseLatest).toHaveBeenCalledWith(2000);

    await user.click(screen.getByRole("button", { name: /all latest/i }));
    expect(onBrowseLatest).toHaveBeenCalledWith(undefined);
  });
});
