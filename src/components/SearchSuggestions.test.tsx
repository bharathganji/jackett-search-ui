import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SearchSuggestions } from "./SearchSuggestions";

describe("SearchSuggestions", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("renders Tip and Trending Topics with h2 headings, Ctrl+K/Cmd+K hint, and keyboard-operable chip buttons", async () => {
    const user = userEvent.setup();
    const onSuggestionClick = vi.fn();

    render(<SearchSuggestions onSuggestionClick={onSuggestionClick} />);

    expect(
      screen.getByRole("heading", { level: 2, name: /tip/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: /trending topics/i })
    ).toBeInTheDocument();

    // Shortcut tip advertises Ctrl+K / Cmd+K instead of bare /
    expect(screen.getByText("Ctrl+K")).toBeInTheDocument();
    expect(screen.getByText("Cmd+K")).toBeInTheDocument();

    const ubuntuChip = screen.getByRole("button", { name: "Ubuntu" });
    expect(ubuntuChip.tagName).toBe("BUTTON");
    ubuntuChip.focus();
    await user.keyboard("{Enter}");
    expect(onSuggestionClick).toHaveBeenCalledWith("Ubuntu");
  });

  it("renders Recent Activity chips with sibling labeled remove buttons that do not trigger search", async () => {
    localStorage.setItem(
      "jackett-recent-searches",
      JSON.stringify(["Debian ISO", "Arch Linux"])
    );
    const user = userEvent.setup();
    const onSuggestionClick = vi.fn();

    render(<SearchSuggestions onSuggestionClick={onSuggestionClick} />);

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
    // Focus moves to the next remaining recent search chip
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Arch Linux" })
    );

    // Removing the last recent chip moves focus to the first trending chip
    await user.click(
      screen.getByRole("button", {
        name: /remove arch linux from recent searches/i,
      })
    );
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Batman" })
    );
  });
});
