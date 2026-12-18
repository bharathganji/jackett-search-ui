import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Indexer } from "@/types/indexer";

import { IndexerListGrid } from "./IndexerListGrid";

const indexers: Indexer[] = [
  { id: "1337x", name: "1337x", site_link: "https://1337x.to" },
  { id: "nyaa", name: "Nyaa", site_link: "https://nyaa.si" },
];

describe("IndexerListGrid", () => {
  it("renders indexer cards, applies healthOverride badge, and toggles selection", async () => {
    const onToggleIndexer = vi.fn();
    const user = userEvent.setup();

    const { rerender } = render(
      <IndexerListGrid
        filteredIndexers={indexers}
        selectedIndexers={["1337x"]}
        healthOverrides={{}}
        onToggleIndexer={onToggleIndexer}
      />
    );

    expect(
      screen.getByRole("checkbox", { name: /1337x/i })
    ).toBeInTheDocument();
    expect(screen.getByText("Nyaa")).toBeInTheDocument();

    await user.click(screen.getByText("Nyaa"));
    expect(onToggleIndexer).toHaveBeenCalledWith("nyaa");

    rerender(
      <IndexerListGrid
        filteredIndexers={indexers}
        selectedIndexers={["1337x"]}
        healthOverrides={{
          "1337x": {
            circuit_state: "open",
            cooldown_remaining_s: 45,
            consecutive_failures: 3,
            last_error: "Timeout",
          },
        }}
        onToggleIndexer={onToggleIndexer}
      />
    );

    expect(screen.getByText(/cooldown/i)).toBeInTheDocument();
  });
});
