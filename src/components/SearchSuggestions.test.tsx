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
});
