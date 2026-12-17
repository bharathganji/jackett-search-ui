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
});
