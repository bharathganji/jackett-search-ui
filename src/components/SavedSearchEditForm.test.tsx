import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import { parseUrlSearchState } from "@/hooks/useUrlSearchState";

import { SavedSearchEditForm } from "./SavedSearchEditForm";

const sampleRecipe: SavedSearchRecipe = {
  id: "r1",
  name: "Dune 4K",
  collection: "Movies",
  tags: ["4k", "hdr"],
  createdAt: 1000,
  state: parseUrlSearchState("?q=dune"),
};

describe("SavedSearchEditForm", () => {
  it("submits trimmed name, collection, parsed comma tags, and optional current filters", () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    const currentState = parseUrlSearchState("?q=dune+part+two");

    render(
      <ul>
        <SavedSearchEditForm
          recipe={sampleRecipe}
          canUpdateCurrentFilters={true}
          onGetCurrentSearchState={() => currentState}
          onSave={onSave}
          onCancel={onCancel}
        />
      </ul>
    );

    fireEvent.change(screen.getByLabelText("Edit saved search name"), {
      target: { value: "  Dune Part Two  " },
    });
    fireEvent.change(screen.getByLabelText("Edit saved search collection"), {
      target: { value: " Sci-Fi " },
    });
    fireEvent.change(screen.getByLabelText("Edit saved search tags"), {
      target: { value: " 4k , imax , , remux " },
    });
    fireEvent.click(screen.getByText("Update with current filters"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSave).toHaveBeenCalledWith({
      name: "Dune Part Two",
      collection: "Sci-Fi",
      tags: ["4k", "imax", "remux"],
      state: currentState,
    });
  });

  it("disables save when name is blank and invokes onCancel on Cancel click", () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();

    render(
      <ul>
        <SavedSearchEditForm
          recipe={sampleRecipe}
          canUpdateCurrentFilters={false}
          onSave={onSave}
          onCancel={onCancel}
        />
      </ul>
    );

    fireEvent.change(screen.getByLabelText("Edit saved search name"), {
      target: { value: "   " },
    });
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });
});
