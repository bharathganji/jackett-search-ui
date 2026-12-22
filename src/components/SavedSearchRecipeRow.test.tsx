import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";

import { SavedSearchRecipeRow } from "./SavedSearchRecipeRow";

const recipe: SavedSearchRecipe = {
  id: "r1",
  name: "Dune 4K",
  collection: "Movies",
  tags: ["4k", "hdr"],
  createdAt: Date.now() - 60_000,
  lastRunAt: Date.now() - 30_000,
  lastUnseenCount: 3,
  lastCheckStatus: "error",
  state: {
    q: "dune",
    indexers: [],
    categories: [],
    fi: [],
    f: "",
    sort: "Seeders",
    dir: "desc",
    facets: DEFAULT_FACET_FILTERS,
  },
};

describe("SavedSearchRecipeRow", () => {
  it("renders unseen badge, tags, error state, and invokes callbacks", () => {
    const onApply = vi.fn();
    const onRetry = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();

    render(
      <ul>
        <SavedSearchRecipeRow
          recipe={recipe}
          subtitle="dune"
          errorText="Timeout"
          canRetry={true}
          runnerRunning={false}
          canEdit={true}
          editBtnRef={vi.fn()}
          deleteBtnRef={vi.fn()}
          onApply={onApply}
          onRetry={onRetry}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      </ul>
    );

    expect(screen.getByText("3 new")).toBeInTheDocument();
    expect(screen.getByText("#4k")).toBeInTheDocument();
    expect(screen.getByText("Timeout")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Dune 4K"));
    expect(onApply).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole("button", { name: /Retry check for Dune 4K/i })
    );
    expect(onRetry).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole("button", { name: /Edit saved search Dune 4K/i })
    );
    expect(onEdit).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole("button", { name: /Delete saved search Dune 4K/i })
    );
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
