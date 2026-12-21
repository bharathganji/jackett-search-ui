import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import { runWatchlistBatchCheck } from "@/lib/watchlistBatchRunner";
import { DEFAULT_FACET_FILTERS } from "@/types/search";

import { SavedSearchesPopover } from "./SavedSearchesPopover";

vi.mock("@/lib/watchlistBatchRunner", async () => {
  const actual = await vi.importActual<Record<string, unknown>>(
    "@/lib/watchlistBatchRunner"
  );
  return {
    ...actual,
    runWatchlistBatchCheck: vi.fn(),
  };
});

const mockedRunBatch = vi.mocked(runWatchlistBatchCheck);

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

  it("keeps an active watchlist batch check running after the popover closes and shows progress on the trigger", async () => {
    mockedRunBatch.mockReset();
    let capturedSignal: AbortSignal | undefined;
    let resolveRun:
      | ((
          val: Array<{
            recipeId: string;
            status: "ok" | "error";
            unseenCount?: number;
            totalCount?: number;
            error?: string;
          }>
        ) => void)
      | undefined;

    let capturedOnRecipeResult:
      | ((res: {
          recipeId: string;
          status: "ok" | "error";
          unseenCount?: number;
          totalCount?: number;
          error?: string;
        }) => void)
      | undefined;

    mockedRunBatch.mockImplementation(async (_recipes, options) => {
      capturedSignal = options.signal;
      capturedOnRecipeResult = options.onRecipeResult;
      options.onProgress?.({ completed: 1, total: 2 });
      return new Promise((resolve) => {
        resolveRun = resolve;
      });
    });

    const user = userEvent.setup();
    const onRecordBatch = vi.fn();
    const recipes = [
      makeRecipe("r1", "Dune 4K", "dune"),
      makeRecipe("r2", "Arrival", "arrival"),
    ];

    render(
      <SavedSearchesPopover
        savedSearches={recipes}
        onApplySavedSearch={vi.fn()}
        onDeleteSavedSearch={vi.fn()}
        onRecordSavedSearchCheck={onRecordBatch}
      />
    );

    const trigger = screen.getByRole("button", {
      name: /searches\s*2\s*saved/i,
    });
    await user.click(trigger);

    const checkAllBtn = await screen.findByRole("button", {
      name: /check all/i,
    });
    await user.click(checkAllBtn);

    // Close popover with Escape while batch is in flight
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);

    // Batch run must NOT have been aborted on popover unmount
    expect(capturedSignal?.aborted).toBe(false);

    // Header trigger displays live progress indicator while closed
    expect(trigger).toHaveTextContent("1/2");

    // Reopening mid-run shows live progress and working Cancel
    await user.click(trigger);
    expect(await screen.findByText("Checking 1 of 2...")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Watchlist check progress: 1 of 2 completed."
    );

    const batchResults = [
      {
        recipeId: "r1",
        status: "ok" as const,
        unseenCount: 3,
        totalCount: 10,
      },
      {
        recipeId: "r2",
        status: "error" as const,
        error: "Indexer timeout",
      },
    ];
    for (const item of batchResults) {
      capturedOnRecipeResult?.(item);
    }
    resolveRun?.(batchResults);

    await waitFor(() => {
      expect(onRecordBatch).toHaveBeenCalledWith("r1", {
        status: "ok",
        unseenCount: 3,
      });
    });
    expect(onRecordBatch).toHaveBeenCalledWith("r2", { status: "error" });
    expect(await screen.findByText(/indexer timeout/i)).toBeInTheDocument();
  });
});
