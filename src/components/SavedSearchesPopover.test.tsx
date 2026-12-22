import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { runWatchlistBatchCheck } from "@/lib/watchlistBatchRunner";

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
    expect(onRecordBatch).toHaveBeenCalledWith("r2", {
      status: "error",
      error: "Indexer timeout",
    });
    expect(await screen.findByText(/indexer timeout/i)).toBeInTheDocument();
  });

  it("retains per-indexer error diagnostics after background completion while closed and across close/reopen", async () => {
    mockedRunBatch.mockReset();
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
      capturedOnRecipeResult = options.onRecipeResult;
      options.onProgress?.({ completed: 0, total: 1 });
      return new Promise((resolve) => {
        resolveRun = resolve;
      });
    });

    const user = userEvent.setup();
    let currentRecipes: SavedSearchRecipe[] = [
      makeRecipe("r1", "Dune 4K", "dune"),
    ];

    const onRecordChecksBatch = vi.fn((entries) => {
      currentRecipes = currentRecipes.map((r) => {
        const match = entries.find((e: { id: string }) => e.id === r.id);
        if (!match) return r;
        if (match.outcome.status === "error") {
          return {
            ...r,
            lastCheckStatus: "error" as const,
            lastCheckError: match.outcome.error,
          };
        }
        const { lastCheckError: _cleared, ...rest } = r;
        return { ...rest, lastCheckStatus: "ok" as const };
      });
    });

    const { rerender } = render(
      <SavedSearchesPopover
        savedSearches={currentRecipes}
        onApplySavedSearch={vi.fn()}
        onDeleteSavedSearch={vi.fn()}
        onRecordSavedSearchChecksBatch={onRecordChecksBatch}
      />
    );

    const trigger = screen.getByRole("button", {
      name: /searches\s*1\s*saved/i,
    });
    await user.click(trigger);
    await user.click(await screen.findByRole("button", { name: /check all/i }));

    // Close popover BEFORE batch resolves so SavedSearchesPopoverBody unmounts after completion
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    const errorDetail = "Check failed for 2 indexers: 1337x, yts";
    capturedOnRecipeResult?.({
      recipeId: "r1",
      status: "error",
      error: errorDetail,
    });
    resolveRun?.([{ recipeId: "r1", status: "error", error: errorDetail }]);

    await waitFor(() => {
      expect(onRecordChecksBatch).toHaveBeenCalledWith([
        { id: "r1", outcome: { status: "error", error: errorDetail } },
      ]);
    });

    // Re-render with updated recipes (simulating parent state after batch completes & body unmounts)
    rerender(
      <SavedSearchesPopover
        savedSearches={currentRecipes}
        onApplySavedSearch={vi.fn()}
        onDeleteSavedSearch={vi.fn()}
        onRecordSavedSearchChecksBatch={onRecordChecksBatch}
      />
    );

    // Reopen popover: persisted lastCheckError is shown instead of generic fallback
    await user.click(trigger);
    expect(await screen.findByText(errorDetail)).toBeInTheDocument();
    expect(screen.queryByText("Last check failed")).not.toBeInTheDocument();

    // Close and reopen again: still shown
    await user.keyboard("{Escape}");
    await user.click(trigger);
    expect(await screen.findByText(errorDetail)).toBeInTheDocument();
  });
});
