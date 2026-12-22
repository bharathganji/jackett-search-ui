import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import * as runnerLib from "@/lib/watchlistBatchRunner";

import { useWatchlistBatchRunner } from "./useWatchlistBatchRunner";

const recipeA: SavedSearchRecipe = {
  id: "r1",
  name: "Recipe A",
  createdAt: 1000,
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

describe("useWatchlistBatchRunner", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("runs batch check and records results via callback", async () => {
    const onRecordCheck = vi.fn();
    vi.spyOn(runnerLib, "runWatchlistBatchCheck").mockImplementation(
      async (recipes, options) => {
        for (const r of recipes) {
          options.onRecipeResult?.({
            recipeId: r.id,
            status: "ok",
            unseenCount: 4,
            totalCount: 10,
          });
        }
        return [
          {
            recipeId: "r1",
            status: "ok",
            unseenCount: 4,
            totalCount: 10,
          },
        ];
      }
    );

    const { result } = renderHook(() => useWatchlistBatchRunner(onRecordCheck));

    await act(async () => {
      await result.current.runBatch([recipeA]);
    });

    expect(result.current.running).toBe(false);
    expect(onRecordCheck).toHaveBeenCalledWith("r1", {
      unseenCount: 4,
      status: "ok",
    });
  });

  it("tracks per-recipe errors when a check fails", async () => {
    const onRecordCheck = vi.fn();
    vi.spyOn(runnerLib, "runWatchlistBatchCheck").mockImplementation(
      async (recipes, options) => {
        for (const r of recipes) {
          options.onRecipeResult?.({
            recipeId: r.id,
            status: "error",
            unseenCount: 0,
            totalCount: 0,
            error: "Network error",
          });
        }
        return [];
      }
    );

    const { result } = renderHook(() => useWatchlistBatchRunner(onRecordCheck));

    await act(async () => {
      await result.current.runBatch([recipeA]);
    });

    expect(result.current.errorsById["r1"]).toBe("Network error");
    expect(onRecordCheck).toHaveBeenCalledWith("r1", {
      status: "error",
      error: "Network error",
    });
  });

  it("forwards per-recipe error message through onRecordChecksBatch", async () => {
    const onRecordChecksBatch = vi.fn();
    vi.spyOn(runnerLib, "runWatchlistBatchCheck").mockImplementation(
      async (recipes, options) => {
        for (const r of recipes) {
          options.onRecipeResult?.({
            recipeId: r.id,
            status: "error",
            unseenCount: 0,
            totalCount: 0,
            error: "Check failed for 1 indexer: yts",
          });
        }
        return [];
      }
    );

    const { result } = renderHook(() =>
      useWatchlistBatchRunner(undefined, onRecordChecksBatch)
    );

    await act(async () => {
      await result.current.runBatch([recipeA]);
    });

    expect(onRecordChecksBatch).toHaveBeenCalledWith([
      {
        id: "r1",
        outcome: {
          status: "error",
          error: "Check failed for 1 indexer: yts",
        },
      },
    ]);
  });
});
