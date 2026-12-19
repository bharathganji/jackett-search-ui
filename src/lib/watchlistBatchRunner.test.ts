import { describe, expect, it, vi } from "vitest";

import {
  DEFAULT_FACET_FILTERS,
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
} from "@/types/search";

import type { SavedSearchRecipe } from "./savedSearchNormalizer";
import {
  formatWatchlistAge,
  runWatchlistBatchCheck,
} from "./watchlistBatchRunner";

function makeRecipe(id: string): SavedSearchRecipe {
  return {
    id,
    name: `Recipe ${id}`,
    createdAt: 1000,
    state: {
      q: `query ${id}`,
      indexers: [],
      categories: [],
      fi: [],
      f: "",
      sort: "Seeders",
      dir: "desc",
      qualityPreset: "balanced_1080p",
      structured: DEFAULT_STRUCTURED_SEARCH_PARAMS,
      facets: DEFAULT_FACET_FILTERS,
    },
  };
}

describe("watchlistBatchRunner", () => {
  it("formats relative watchlist ages", () => {
    const now = 1_700_000_000_000;
    expect(formatWatchlistAge(undefined, now)).toBe("Never run");
    expect(formatWatchlistAge(now - 20_000, now)).toBe("Just now");
    expect(formatWatchlistAge(now - 5 * 60_000, now)).toBe("5m ago");
    expect(formatWatchlistAge(now - 3 * 3600_000, now)).toBe("3h ago");
    expect(formatWatchlistAge(now - 4 * 86400_000, now)).toBe("4d ago");
  });

  it("enforces max concurrency of 2 and isolates per-recipe errors", async () => {
    const recipes = [
      makeRecipe("1"),
      makeRecipe("2"),
      makeRecipe("3"),
      makeRecipe("4"),
    ];
    let inFlight = 0;
    let peakInFlight = 0;
    const progressCalls: Array<{ completed: number; total: number }> = [];
    const controller = new AbortController();

    const results = await runWatchlistBatchCheck(recipes, {
      concurrency: 2,
      signal: controller.signal,
      onProgress: (p) => progressCalls.push(p),
      checkRecipe: async (recipe) => {
        inFlight += 1;
        peakInFlight = Math.max(peakInFlight, inFlight);
        await new Promise((r) => setTimeout(r, 10));
        inFlight -= 1;
        if (recipe.id === "2") {
          throw new Error("Indexer timeout");
        }
        return { unseenCount: Number(recipe.id), totalCount: 10 };
      },
    });

    expect(peakInFlight).toBeLessThanOrEqual(2);
    expect(results).toHaveLength(4);
    expect(results.find((r) => r.recipeId === "2")).toEqual({
      recipeId: "2",
      status: "error",
      error: "Indexer timeout",
    });
    expect(results.find((r) => r.recipeId === "3")).toEqual({
      recipeId: "3",
      status: "ok",
      unseenCount: 3,
      totalCount: 10,
    });
    expect(progressCalls[progressCalls.length - 1]).toEqual({
      completed: 4,
      total: 4,
    });
  });

  it("cancels remaining work when aborted", async () => {
    const recipes = [makeRecipe("1"), makeRecipe("2"), makeRecipe("3")];
    const controller = new AbortController();
    const checkRecipe = vi.fn(async () => {
      controller.abort();
      return { unseenCount: 1, totalCount: 1 };
    });

    const results = await runWatchlistBatchCheck(recipes, {
      concurrency: 1,
      signal: controller.signal,
      checkRecipe,
    });

    expect(checkRecipe).toHaveBeenCalledTimes(1);
    expect(results).toHaveLength(0);
  });
});
