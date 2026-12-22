import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";

import {
  MAX_SAVED_SEARCHES,
  SAVED_SEARCHES_STORAGE_KEY,
  useSavedSearches,
} from "./useSavedSearches";
import type { UrlSearchState } from "./useUrlSearchState";

function makeState(overrides: Partial<UrlSearchState> = {}): UrlSearchState {
  return {
    q: "dune",
    indexers: ["yts", "1337x"],
    categories: [2045],
    fi: [],
    f: "-cam",
    sort: "Seeders",
    dir: "desc",
    facets: {
      ...DEFAULT_FACET_FILTERS,
      qualities: ["2160p"],
      sources: ["REMUX"],
      hdr: ["DV"],
      freeleechOnly: true,
    },
    ...overrides,
  };
}

describe("useSavedSearches", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it("saves and deletes search recipes with full facet state", () => {
    const { result } = renderHook(() => useSavedSearches());

    let savedId = "";
    act(() => {
      const saved = result.current.saveSearch("Dune 4K Freeleech", makeState());
      expect(saved).not.toBeNull();
      savedId = saved!.id;
    });

    expect(result.current.savedSearches).toHaveLength(1);
    const recipe = result.current.savedSearches[0]!;
    expect(recipe.name).toBe("Dune 4K Freeleech");
    expect(recipe.state.q).toBe("dune");
    expect(recipe.state.categories).toEqual([2045]);
    expect(recipe.state.facets.sources).toEqual(["REMUX"]);
    expect(recipe.state.facets.hdr).toEqual(["DV"]);
    expect(recipe.state.facets.freeleechOnly).toBe(true);

    act(() => {
      result.current.deleteSavedSearch(savedId);
    });
    expect(result.current.savedSearches).toHaveLength(0);
  });

  it("rejects blank names or blank queries", () => {
    const { result } = renderHook(() => useSavedSearches());
    act(() => {
      expect(result.current.saveSearch("  ", makeState())).toBeNull();
      expect(
        result.current.saveSearch("Valid", makeState({ q: "  " }))
      ).toBeNull();
    });
    expect(result.current.savedSearches).toHaveLength(0);
  });

  it("enforces MAX_SAVED_SEARCHES cap and recovers from corrupted storage", () => {
    window.localStorage.setItem(SAVED_SEARCHES_STORAGE_KEY, "corrupted[");
    const { result } = renderHook(() => useSavedSearches());
    expect(result.current.savedSearches).toEqual([]);

    for (let i = 0; i < MAX_SAVED_SEARCHES + 5; i++) {
      act(() => {
        result.current.saveSearch(
          `Recipe ${i}`,
          makeState({ q: `query ${i}` })
        );
      });
    }
    expect(result.current.savedSearches).toHaveLength(MAX_SAVED_SEARCHES);
  });

  it("returns exact numeric import counts in merge and replace modes", () => {
    const { result } = renderHook(() => useSavedSearches());

    act(() => {
      result.current.saveSearch("Existing", makeState());
    });

    const existingId = result.current.savedSearches[0]!.id;
    let mergeCount = -1;
    act(() => {
      mergeCount = result.current.importSavedSearches(
        [
          {
            id: existingId,
            name: "Dup",
            createdAt: 1,
            state: makeState({ q: "dup" }),
          },
          {
            id: "s-2",
            name: "Sci-Fi",
            createdAt: 2,
            state: makeState({ q: "blade runner" }),
          },
        ],
        "merge"
      );
    });
    expect(mergeCount).toBe(1);
    expect(result.current.savedSearches).toHaveLength(2);

    let replaceCount = -1;
    act(() => {
      replaceCount = result.current.importSavedSearches(
        [
          {
            id: "s-99",
            name: "Replaced",
            createdAt: 3,
            state: makeState({ q: "arrival" }),
          },
        ],
        "replace"
      );
    });
    expect(replaceCount).toBe(1);
    expect(result.current.savedSearches).toHaveLength(1);
  });

  it("updates saved search metadata/state and records lastRunAt + capped lastSeenKeys", () => {
    const { result } = renderHook(() => useSavedSearches());
    let id = "";
    act(() => {
      const saved = result.current.saveSearch("Initial", makeState());
      id = saved!.id;
    });

    act(() => {
      result.current.updateSavedSearch(id, {
        name: "Renamed",
        collection: "Movies",
        tags: ["4k", "hdr"],
        state: makeState({ q: "dune part two" }),
      });
    });

    expect(result.current.savedSearches[0]?.name).toBe("Renamed");
    expect(result.current.savedSearches[0]?.collection).toBe("Movies");
    expect(result.current.savedSearches[0]?.tags).toEqual(["4k", "hdr"]);
    expect(result.current.savedSearches[0]?.state.q).toBe("dune part two");

    const keys = Array.from({ length: 240 }, (_, i) => `k-${i}`);
    act(() => {
      result.current.recordSavedSearchRun(id, keys);
    });

    expect(result.current.savedSearches[0]?.lastRunAt).toBeGreaterThan(0);
    expect(result.current.savedSearches[0]?.lastSeenKeys).toHaveLength(200);
  });

  it("batches multiple watchlist check outcomes into a single localStorage write", () => {
    const { result } = renderHook(() => useSavedSearches());
    let id1 = "";
    let id2 = "";
    act(() => {
      id1 = result.current.saveSearch("Recipe A", makeState({ q: "dune" }))!.id;
      id2 = result.current.saveSearch(
        "Recipe B",
        makeState({ q: "blade runner" })
      )!.id;
    });

    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
    setItemSpy.mockClear();

    act(() => {
      result.current.recordSavedSearchChecksBatch([
        {
          id: id1,
          outcome: {
            status: "ok",
            unseenCount: 2,
            checkedAt: 1700000100000,
          },
        },
        {
          id: id2,
          outcome: {
            status: "ok",
            unseenCount: 1,
            checkedAt: 1700000200000,
          },
        },
      ]);
    });

    expect(setItemSpy).toHaveBeenCalledTimes(1);
    const updated1 = result.current.savedSearches.find((r) => r.id === id1);
    const updated2 = result.current.savedSearches.find((r) => r.id === id2);
    expect(updated1?.lastUnseenCount).toBe(2);
    expect(updated1?.lastRunAt).toBe(1700000100000);
    expect(updated1?.lastCheckStatus).toBe("ok");
    expect(updated2?.lastUnseenCount).toBe(1);
    expect(updated2?.lastRunAt).toBe(1700000200000);
    expect(updated2?.lastCheckStatus).toBe("ok");
    setItemSpy.mockRestore();
  });

  it("persists bounded lastCheckError across reloads, preserves it on metadata edits, and clears it on ok check or manual run", () => {
    const { result, unmount } = renderHook(() => useSavedSearches());
    let id = "";
    act(() => {
      id = result.current.saveSearch("Watchlist", makeState())!.id;
    });

    act(() => {
      result.current.recordSavedSearchChecksBatch([
        {
          id,
          outcome: {
            status: "error",
            error: "  Check failed for 2 indexers:\n yts, 1337x  ",
          },
        },
      ]);
    });

    expect(result.current.savedSearches[0]?.lastCheckStatus).toBe("error");
    expect(result.current.savedSearches[0]?.lastCheckError).toBe(
      "Check failed for 2 indexers: yts, 1337x"
    );

    // Editing metadata preserves lastCheckError
    act(() => {
      result.current.updateSavedSearch(id, {
        name: "Watchlist Renamed",
        collection: "Sci-Fi",
        tags: ["4k"],
      });
    });
    expect(result.current.savedSearches[0]?.lastCheckError).toBe(
      "Check failed for 2 indexers: yts, 1337x"
    );

    // Survives page reload (remount from localStorage)
    unmount();
    const { result: reloaded } = renderHook(() => useSavedSearches());
    expect(reloaded.current.savedSearches[0]?.lastCheckStatus).toBe("error");
    expect(reloaded.current.savedSearches[0]?.lastCheckError).toBe(
      "Check failed for 2 indexers: yts, 1337x"
    );

    // Cleared on ok check
    act(() => {
      reloaded.current.recordSavedSearchCheck(id, {
        status: "ok",
        unseenCount: 0,
      });
    });
    expect(reloaded.current.savedSearches[0]?.lastCheckStatus).toBe("ok");
    expect(reloaded.current.savedSearches[0]?.lastCheckError).toBeUndefined();

    // Re-record error via single check, then clear on manual run
    act(() => {
      reloaded.current.recordSavedSearchCheck(id, {
        status: "error",
        error: "Search stream ended before completion",
      });
    });
    expect(reloaded.current.savedSearches[0]?.lastCheckError).toBe(
      "Search stream ended before completion"
    );

    act(() => {
      reloaded.current.recordSavedSearchRun(id, ["hash-1"]);
    });
    expect(reloaded.current.savedSearches[0]?.lastCheckStatus).toBe("ok");
    expect(reloaded.current.savedSearches[0]?.lastCheckError).toBeUndefined();
  });
});
