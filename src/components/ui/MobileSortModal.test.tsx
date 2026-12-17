import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { getNextMenuIndex } from "@/lib/menuNavigation";

import { MobileSortModal, type SortOption } from "./MobileSortModal";

const OPTIONS: SortOption[] = [
  { key: "Seeders", label: "Seeds" },
  { key: "Size", label: "Size" },
  { key: "Title", label: "Title" },
  { key: "Relevance", label: "Relevance" },
];

describe("getNextMenuIndex", () => {
  it("handles ArrowDown, ArrowUp, Home, End, wrap-around, and empty lists", () => {
    expect(getNextMenuIndex(0, "ArrowDown", 4)).toBe(1);
    expect(getNextMenuIndex(3, "ArrowDown", 4)).toBe(0);
    expect(getNextMenuIndex(0, "ArrowUp", 4)).toBe(3);
    expect(getNextMenuIndex(2, "Home", 4)).toBe(0);
    expect(getNextMenuIndex(1, "End", 4)).toBe(3);
    expect(getNextMenuIndex(0, "ArrowDown", 0)).toBe(-1);
  });
});

describe("MobileSortModal", () => {
  it("exposes WAI-ARIA menu button semantics, roving focus, Escape dismissal, and focus return", async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();

    render(
      <MobileSortModal
        currentSort="Seeders"
        currentDirection="desc"
        onSort={onSort}
        options={OPTIONS}
      />
    );

    const trigger = screen.getByRole("button", { name: /seeds/i });
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).not.toHaveAttribute("aria-controls");

    // Open menu via click
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const menuId = trigger.getAttribute("aria-controls");
    expect(menuId).toBeTruthy();

    const menu = screen.getByRole("menu", { name: /sort by/i });
    expect(menu).toHaveAttribute("id", menuId!);

    const items = screen.getAllByRole("menuitemradio");
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveAttribute("aria-checked", "true");
    expect(items[1]).toHaveAttribute("aria-checked", "false");
    expect(document.activeElement).toBe(items[0]);

    // ArrowDown, End, Home, ArrowUp wrap-around
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(items[1]);
    expect(items[1]).toHaveAttribute("tabindex", "0");
    expect(items[0]).toHaveAttribute("tabindex", "-1");

    await user.keyboard("{End}");
    expect(document.activeElement).toBe(items[3]);

    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(items[0]);

    await user.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(items[3]);

    await user.keyboard("{Home}");
    expect(document.activeElement).toBe(items[0]);

    // Escape closes menu and returns focus to trigger
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(document.activeElement).toBe(trigger);

    // ArrowUp on trigger opens menu at last item and Enter selects it
    await user.keyboard("{ArrowUp}");
    const reopenedItems = screen.getAllByRole("menuitemradio");
    expect(document.activeElement).toBe(reopenedItems[3]);

    await user.keyboard("{Enter}");
    expect(onSort).toHaveBeenCalledWith("Relevance", "desc");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });

  it("closes cleanly on Tab without trapping focus", async () => {
    const user = userEvent.setup();

    render(
      <MobileSortModal
        currentSort="Seeders"
        currentDirection="desc"
        onSort={vi.fn()}
        options={OPTIONS}
      />
    );

    const trigger = screen.getByRole("button", { name: /seeds/i });
    await user.click(trigger);
    expect(screen.getByRole("menu")).toBeInTheDocument();

    await user.keyboard("{Tab}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("restores focus to trigger when dismissed via backdrop click", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MobileSortModal
        currentSort="Seeders"
        currentDirection="desc"
        onSort={vi.fn()}
        options={OPTIONS}
      />
    );

    const trigger = screen.getByRole("button", { name: /seeds/i });
    await user.click(trigger);
    expect(screen.getByRole("menu")).toBeInTheDocument();

    const backdrop = container.querySelector(".fixed.inset-0");
    expect(backdrop).not.toBeNull();
    await user.click(backdrop!);

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });
});
