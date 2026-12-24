import { createRef } from "react";

import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SearchForm, type SearchFormHandle } from "./SearchForm";

describe("SearchForm", () => {
  it("owns local typing state, submits query string, and supports imperative handle", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    const ref = createRef<SearchFormHandle>();

    render(
      <SearchForm
        ref={ref}
        onSubmit={onSubmit}
        onCancel={onCancel}
        loading={false}
      />
    );

    const input = screen.getByPlaceholderText(/search for movies/i);
    await user.type(input, "Ubuntu 24.04");
    expect(input).toHaveValue("Ubuntu 24.04");

    fireEvent.submit(input.closest("form")!);
    expect(onSubmit).toHaveBeenCalledWith("Ubuntu 24.04");

    // Imperative setQuery and focus
    act(() => {
      ref.current?.setQuery("Batman");
      ref.current?.focus();
    });

    expect(input).toHaveValue("Batman");
    expect(document.activeElement).toBe(input);

    // Clear button clears input and returns focus to the input
    await user.click(screen.getByRole("button", { name: /clear search/i }));
    expect(input).toHaveValue("");
    expect(document.activeElement).toBe(input);
  });

  it("exposes a search landmark and programmatically associated label", () => {
    render(
      <SearchForm onSubmit={vi.fn()} onCancel={vi.fn()} loading={false} />
    );

    const searchLandmark = screen.getByRole("search", {
      name: /torrent search/i,
    });
    expect(searchLandmark).toBeInTheDocument();

    const labeledInput = screen.getByLabelText(/search torrents/i);
    expect(labeledInput).toBeInTheDocument();
    expect(labeledInput.id).toBeTruthy();
  });

  it("keeps search input unlocked while loading and allows submitting a new search or cancelling", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onCancel = vi.fn();

    render(
      <SearchForm onSubmit={onSubmit} onCancel={onCancel} loading={true} />
    );

    const input = screen.getByLabelText(/search torrents/i);
    expect(input).not.toBeDisabled();

    await user.type(input, "Interstellar");
    fireEvent.submit(input.closest("form")!);
    expect(onSubmit).toHaveBeenCalledWith("Interstellar");

    await user.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("opens grid combobox suggestions on focus with no popular terms and supports ArrowDown, ArrowRight, and Enter", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    window.localStorage.setItem(
      "jackett-recent-searches",
      JSON.stringify([
        { query: "Dune Part Two", timestamp: Date.now(), resultCount: 42 },
        {
          query: "Ubuntu 24.04",
          timestamp: Date.now() - 1000,
          resultCount: 15,
        },
      ])
    );

    render(
      <SearchForm onSubmit={onSubmit} onCancel={vi.fn()} loading={false} />
    );

    const input = screen.getByRole("combobox");
    // No dangling aria-controls when closed
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(input).not.toHaveAttribute("aria-controls");

    await user.click(input);

    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(input).toHaveAttribute("aria-controls");
    expect(await screen.findByRole("grid")).toBeInTheDocument();
    expect(screen.getByText("Dune Part Two")).toBeInTheDocument();
    // Popular terms are completely removed
    expect(screen.queryByText("Popular")).not.toBeInTheDocument();
    expect(screen.queryByText("Batman")).not.toBeInTheDocument();

    // ArrowDown enters row 0 col 0 ("Dune Part Two"), ArrowRight moves to Remove cell, ArrowLeft back
    await user.keyboard("{ArrowDown}{ArrowRight}{ArrowLeft}{Enter}");
    expect(onSubmit).toHaveBeenCalledWith("Dune Part Two");
    window.localStorage.clear();
  });

  it("does not open empty suggestion popup when there are no recent or saved searches", async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    render(
      <SearchForm onSubmit={vi.fn()} onCancel={vi.fn()} loading={false} />
    );

    const input = screen.getByRole("combobox");
    await user.click(input);
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(input).not.toHaveAttribute("aria-controls");
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
  });

  it("supports multi-select Torznab subcategories via popover with removable chips", async () => {
    const user = userEvent.setup();
    const onCategoriesChange = vi.fn();

    render(
      <SearchForm
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        loading={false}
        selectedCategories={[2045]}
        onCategoriesChange={onCategoriesChange}
      />
    );

    // Selected subcategory chip is shown with remove button
    const removeBtn = await screen.findByRole("button", {
      name: /remove category movies uhd/i,
    });
    expect(removeBtn).toBeInTheDocument();

    // Open category popover and toggle Movies group (2000)
    await user.click(
      screen.getByRole("button", { name: /search categories/i })
    );
    const moviesCheckbox = await screen.findByRole("checkbox", {
      name: /^Movies$/i,
    });
    await user.click(moviesCheckbox);
    expect(onCategoriesChange).toHaveBeenCalledWith([2045, 2000]);
  });

  it("shows in-flight Search now button for ID-only structured searches while loading", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <SearchForm
        onSubmit={onSubmit}
        onCancel={vi.fn()}
        loading={true}
        structuredParams={{
          searchType: "tvsearch",
          imdbId: "tt0903747",
          tmdbId: "",
          tvdbId: "",
          season: "5",
          ep: "16",
          year: "",
        }}
      />
    );

    const searchNowBtn = screen.getByRole("button", { name: /search now/i });
    expect(searchNowBtn).toBeInTheDocument();
    await user.click(searchNowBtn);
    expect(onSubmit).toHaveBeenCalledWith("");
  });

  it("supports 3-column grid keyboard navigation (ArrowRight to pin/remove, ArrowDown clamping to 2-col saved row)", async () => {
    const user = userEvent.setup();
    const onSaveRecentSearch = vi.fn();
    window.localStorage.setItem(
      "jackett-recent-searches",
      JSON.stringify([{ query: "dune", timestamp: 1700000000000 }])
    );

    render(
      <SearchForm
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        loading={false}
        onSaveRecentSearch={onSaveRecentSearch}
        onApplySavedSearch={vi.fn()}
        savedSearches={[
          {
            id: "s1",
            name: "Sci-Fi",
            createdAt: 1700000000000,
            state: {
              q: "dune",
              indexers: [],
              categories: [],
              fi: [],
              f: "",
              sort: "BestMatch",
              dir: "desc",
              qualityPreset: "balanced_1080p",
              structured: {
                searchType: "search",
                imdbId: "",
                tmdbId: "",
                tvdbId: "",
                season: "",
                ep: "",
                year: "",
              },
              facets: {
                hideDead: false,
                minSeeders: 0,
                sizePreset: null,
                minGB: null,
                maxGB: null,
                qualities: [],
                codecs: [],
                sources: [],
                hdr: [],
                year: null,
                freeleechOnly: false,
                seasons: [],
                tvMode: null,
                audio: [],
                releaseGroups: [],
                publishAge: null,
                trackerType: null,
              },
            },
          },
        ]}
        onDeleteSavedSearch={vi.fn()}
      />
    );

    const input = screen.getByRole("combobox");
    await user.click(input);
    // Row 0 is saved search (2 cols), Row 1 is recent search (3 cols)
    await user.keyboard("{ArrowDown}{ArrowDown}");
    // Row 1 Col 0 (recent query) -> ArrowRight to Col 1 (Pin) -> Enter
    await user.keyboard("{ArrowRight}{Enter}");
    expect(onSaveRecentSearch).toHaveBeenCalledTimes(1);

    // ArrowRight to Col 2 (Remove) -> ArrowUp clamps to Col 1 (Delete) on 2-col saved row 0
    await user.keyboard("{ArrowRight}{ArrowUp}");
    expect(input.getAttribute("aria-activedescendant")).toMatch(/-cell-0-1$/);
  });

  it("gates onInputFocus preload on user intent rather than programmatic mount autofocus", async () => {
    const user = userEvent.setup();
    const onInputFocus = vi.fn();
    const formRef = { current: null as SearchFormHandle | null };

    render(
      <SearchForm
        ref={formRef}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
        loading={false}
        onInputFocus={onInputFocus}
      />
    );

    formRef.current?.focus({ programmatic: true });
    expect(onInputFocus).not.toHaveBeenCalled();

    const input = screen.getByRole("combobox");
    await user.type(input, "d");
    expect(onInputFocus).toHaveBeenCalled();
  });
});
