import { afterEach, describe, expect, it, vi } from "vitest";

import { createDefaultUrlSearchState } from "@/lib/urlSearchStateDefaults";

import {
  readColdStartIndexerProfiles,
  readColdStartSavedSearches,
} from "./coldStartStorageReaders";

function stubLocalStorage(store: Record<string, string>) {
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => store[key] ?? null,
    },
  });
}

describe("coldStartStorageReaders", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns empty arrays when window is undefined or storage is invalid", () => {
    expect(readColdStartSavedSearches()).toEqual([]);
    expect(readColdStartIndexerProfiles()).toEqual([]);

    stubLocalStorage({
      "jackett-saved-searches": "not-json[",
      "jackett-indexer-profiles": "{}",
    });
    expect(readColdStartSavedSearches()).toEqual([]);
    expect(readColdStartIndexerProfiles()).toEqual([]);
  });

  it("reads valid deduplicated saved searches and indexer profiles", () => {
    const state = createDefaultUrlSearchState();
    stubLocalStorage({
      "jackett-saved-searches": JSON.stringify([
        null,
        { id: "s1", name: "Dune", createdAt: 1, state },
        { id: "s1", name: "Dup", createdAt: 2, state },
      ]),
      "jackett-indexer-profiles": JSON.stringify([
        {
          id: "p1",
          name: "Movies",
          indexerIds: ["yts"],
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: "p1",
          name: "Dup",
          indexerIds: ["yts"],
          createdAt: 2,
          updatedAt: 2,
        },
        { id: "p2", name: "Empty", indexerIds: [], createdAt: 3, updatedAt: 3 },
      ]),
    });

    expect(readColdStartSavedSearches()).toHaveLength(1);
    expect(readColdStartSavedSearches()[0]?.name).toBe("Dune");
    expect(readColdStartIndexerProfiles()).toHaveLength(1);
    expect(readColdStartIndexerProfiles()[0]?.name).toBe("Movies");
  });
});
