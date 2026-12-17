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

  it("opens combobox suggestions on focus and supports keyboard ArrowDown + Enter", async () => {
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
    await user.click(input);

    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(screen.getByText("Dune Part Two")).toBeInTheDocument();

    await user.keyboard("{ArrowDown}{Enter}");
    expect(onSubmit).toHaveBeenCalledWith("Dune Part Two");
    window.localStorage.clear();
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
    const removeBtn = screen.getByRole("button", {
      name: /remove category movies uhd/i,
    });
    expect(removeBtn).toBeInTheDocument();

    // Open category popover and toggle Movies group (2000)
    await user.click(
      screen.getByRole("button", { name: /search categories/i })
    );
    const moviesCheckbox = screen.getByRole("checkbox", { name: /^Movies$/i });
    await user.click(moviesCheckbox);
    expect(onCategoriesChange).toHaveBeenCalledWith([2045, 2000]);
  });
});
