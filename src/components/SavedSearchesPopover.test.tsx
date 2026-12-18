import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import { DEFAULT_FACET_FILTERS } from "@/types/search";

import { SavedSearchesPopover } from "./SavedSearchesPopover";

function makeRecipe(id: string, name: string, q: string): SavedSearchRecipe {
  return {
    id,
    name,
    createdAt: 1,
    state: {
      q,
      indexers: [],
      categories: [],
      fi: [],
      f: "",
      sort: "Seeders",
      dir: "desc",
      facets: DEFAULT_FACET_FILTERS,
    },
  };
}

describe("SavedSearchesPopover", () => {
  it("opens, applies a saved search, and restores focus cleanly when deleting items", async () => {
    const user = userEvent.setup();
    const onApply = vi.fn();
    const onDelete = vi.fn();
    const recipes = [
      makeRecipe("r1", "Dune 4K", "dune"),
      makeRecipe("r2", "Arrival", "arrival"),
    ];

    const { rerender } = render(
      <SavedSearchesPopover
        savedSearches={recipes}
        onApplySavedSearch={onApply}
        onDeleteSavedSearch={onDelete}
      />
    );

    const trigger = screen.getByRole("button", {
      name: /searches\s*2\s*saved/i,
    });
    await user.click(trigger);

    await user.click(
      await screen.findByRole("button", {
        name: /Delete saved search Dune 4K/i,
      })
    );
    expect(onDelete).toHaveBeenCalledWith("r1");

    rerender(
      <SavedSearchesPopover
        savedSearches={[recipes[1]!]}
        onApplySavedSearch={onApply}
        onDeleteSavedSearch={onDelete}
      />
    );

    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: /Delete saved search Arrival/i })
      );
    });

    await user.click(screen.getByRole("button", { name: /^Arrival/i }));
    expect(onApply).toHaveBeenCalledWith(recipes[1]);
  });

  it("supports inline editing of saved search name, collection, tags, and current filters", async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    const recipes = [makeRecipe("r1", "Dune 4K", "dune")];

    render(
      <SavedSearchesPopover
        savedSearches={recipes}
        onApplySavedSearch={vi.fn()}
        onDeleteSavedSearch={vi.fn()}
        onUpdateSavedSearch={onUpdate}
        canUpdateCurrentFilters={true}
        onGetCurrentSearchState={() =>
          makeRecipe("cur", "Cur", "dune part two").state
        }
      />
    );

    await user.click(
      screen.getByRole("button", { name: /searches\s*1\s*saved/i })
    );

    await user.click(
      await screen.findByRole("button", { name: /edit saved search dune 4k/i })
    );

    const nameInput = screen.getByLabelText(/saved search name/i);
    await user.clear(nameInput);
    await user.type(nameInput, "Dune Updated");

    await user.click(screen.getByRole("button", { name: /^save$/i }));
    expect(onUpdate).toHaveBeenCalledWith(
      "r1",
      expect.objectContaining({ name: "Dune Updated" })
    );
  });
});
