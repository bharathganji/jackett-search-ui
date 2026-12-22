import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";

import type { SavedSearchRecipe } from "./savedSearchNormalizer";
import { streamSSE } from "./sseClient";
import {
  checkSingleSavedSearch,
  formatWatchlistAge,
  runWatchlistBatchCheck,
} from "./watchlistBatchRunner";

vi.mock("./sseClient", () => ({
  streamSSE: vi.fn(),
}));

const mockedStreamSSE = vi.mocked(streamSSE);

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

  describe("checkSingleSavedSearch SSE stream validation", () => {
    beforeEach(() => {
      mockedStreamSSE.mockReset();
    });

    it("throws on SSE error frames", async () => {
      mockedStreamSSE.mockImplementation(async (options) => {
        options.onEvent({ event: "error", data: "Jackett API key invalid" });
      });

      await expect(
        checkSingleSavedSearch(makeRecipe("1"), new AbortController().signal)
      ).rejects.toThrow("Jackett API key invalid");
    });

    it("throws on indexer_error frames with structured details", async () => {
      mockedStreamSSE.mockImplementation(async (options) => {
        options.onEvent({
          event: "indexer_error",
          data: JSON.stringify({ indexer: "1337x", error: "Upstream 502" }),
        });
        options.onEvent({
          event: "search_complete",
          data: JSON.stringify({ status: "ok" }),
        });
      });

      await expect(
        checkSingleSavedSearch(makeRecipe("1"), new AbortController().signal)
      ).rejects.toThrow("Check failed for 1 indexer: 1337x");
    });

    it("throws when search_complete reports failed indexers or failed status", async () => {
      mockedStreamSSE.mockImplementation(async (options) => {
        options.onEvent({
          event: "search_complete",
          data: JSON.stringify({
            failed: [{ indexer: "RARBG", error: "Timed out" }],
          }),
        });
      });

      await expect(
        checkSingleSavedSearch(makeRecipe("1"), new AbortController().signal)
      ).rejects.toThrow("Check failed for 1 indexer: RARBG");

      mockedStreamSSE.mockImplementation(async (options) => {
        options.onEvent({
          event: "search_complete",
          data: JSON.stringify({ indexer: "YTS", status: "failed" }),
        });
      });

      await expect(
        checkSingleSavedSearch(makeRecipe("2"), new AbortController().signal)
      ).rejects.toThrow("Check failed for 1 indexer: YTS");
    });

    it("throws on premature EOF when stream closes without search_complete or close", async () => {
      mockedStreamSSE.mockImplementation(async () => {
        // Stream ends without terminal completion event
      });

      await expect(
        checkSingleSavedSearch(makeRecipe("1"), new AbortController().signal)
      ).rejects.toThrow(/ended before completion/i);
    });

    it("succeeds with 0 results on clean search_complete or close frame", async () => {
      mockedStreamSSE.mockImplementation(async (options) => {
        options.onEvent({
          event: "search_complete",
          data: JSON.stringify({ status: "ok" }),
        });
      });

      const res1 = await checkSingleSavedSearch(
        makeRecipe("1"),
        new AbortController().signal
      );
      expect(res1).toEqual({ unseenCount: 0, totalCount: 0 });

      mockedStreamSSE.mockImplementation(async (options) => {
        options.onEvent({ event: "close", data: "" });
      });

      const res2 = await checkSingleSavedSearch(
        makeRecipe("2"),
        new AbortController().signal
      );
      expect(res2).toEqual({ unseenCount: 0, totalCount: 0 });
    });

    it("rethrows AbortError when aborted externally", async () => {
      const controller = new AbortController();
      mockedStreamSSE.mockImplementation(async (options) => {
        controller.abort();
        if (options.signal?.aborted) {
          throw new DOMException("Aborted", "AbortError");
        }
      });

      await expect(
        checkSingleSavedSearch(makeRecipe("1"), controller.signal)
      ).rejects.toMatchObject({ name: "AbortError" });
    });
  });
});
