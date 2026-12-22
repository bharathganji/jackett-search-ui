import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";

import { ZeroResultsState } from "./ZeroResultsState";

describe("ZeroResultsState", () => {
  it("renders a structured heading without empty quotes and triggers relaxation buttons for ID-only TV search", async () => {
    const user = userEvent.setup();
    const onRelaxStructured = vi.fn();
    const onClearCategory = vi.fn();

    render(
      <ZeroResultsState
        query=""
        searchMode="all"
        selectedIndexerCount={0}
        selectedCategories={[5040]}
        failedIndexers={[]}
        structuredParams={{
          ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
          searchType: "tvsearch",
          imdbId: "tt0903747",
          season: "5",
          ep: "16",
        }}
        onBroadenQuery={vi.fn()}
        onSearchAllIndexers={vi.fn()}
        onRetryFailed={vi.fn()}
        onClearSearch={vi.fn()}
        onClearCategory={onClearCategory}
        onRelaxStructured={onRelaxStructured}
      />
    );

    const heading = screen.getByRole("heading", { level: 2 });
    expect(heading.textContent).toBe(
      "No torrents found for TV · tt0903747 · S05E16"
    );
    expect(heading.textContent).not.toContain('""');
    expect(screen.getByText("tt0903747")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /drop episode/i }));
    expect(onRelaxStructured).toHaveBeenCalledWith(
      expect.objectContaining({
        searchType: "tvsearch",
        imdbId: "tt0903747",
        season: "5",
        ep: "",
      })
    );

    await user.click(screen.getByRole("button", { name: /drop season/i }));
    expect(onRelaxStructured).toHaveBeenLastCalledWith(
      expect.objectContaining({
        searchType: "tvsearch",
        imdbId: "tt0903747",
        season: "",
        ep: "",
      })
    );

    await user.click(
      screen.getByRole("button", { name: /search all categories/i })
    );
    expect(onClearCategory).toHaveBeenCalledTimes(1);
  });

  it("offers Drop year and Search by title in All mode when query and structured params are combined", async () => {
    const user = userEvent.setup();
    const onRelaxStructured = vi.fn();

    render(
      <ZeroResultsState
        query="Inception"
        searchMode="all"
        selectedIndexerCount={0}
        selectedCategories={[]}
        failedIndexers={[]}
        structuredParams={{
          ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
          searchType: "movie",
          imdbId: "tt1375666",
          year: "2010",
        }}
        onBroadenQuery={vi.fn()}
        onSearchAllIndexers={vi.fn()}
        onRetryFailed={vi.fn()}
        onClearSearch={vi.fn()}
        onRelaxStructured={onRelaxStructured}
      />
    );

    await user.click(screen.getByRole("button", { name: /drop year/i }));
    expect(onRelaxStructured).toHaveBeenCalledWith(
      expect.objectContaining({
        searchType: "movie",
        imdbId: "tt1375666",
        year: "",
      })
    );

    await user.click(
      screen.getByRole("button", { name: /search by title in all mode/i })
    );
    expect(onRelaxStructured).toHaveBeenLastCalledWith(
      DEFAULT_STRUCTURED_SEARCH_PARAMS
    );
  });
});
