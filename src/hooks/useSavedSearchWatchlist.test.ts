import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import {
  DEFAULT_FACET_FILTERS,
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  type JackettSearchResult,
} from "@/types/search";

import { useSavedSearchWatchlist } from "./useSavedSearchWatchlist";

const makeResult = (hash: string): JackettSearchResult => ({
  Title: `Release ${hash}`,
  Link: `magnet:?xt=urn:btih:${hash}`,
  InfoHash: hash,
  Seeders: 10,
  Leechers: 1,
  Size: 1024,
  IndexerId: "1337x",
  Year: 2024,
  Details: `https://example.com/${hash}`,
});

const makeRecipe = (
  overrides: Partial<SavedSearchRecipe> = {}
): SavedSearchRecipe => ({
  id: "r1",
  name: "Dune Watch",
  createdAt: 1700000000000,
  collection: "Sci-Fi",
  state: {
    q: "dune",
    indexers: [],
    categories: [],
    fi: [],
    f: "",
    sort: "Seeders",
    dir: "desc",
    qualityPreset: "balanced",
    structured: DEFAULT_STRUCTURED_SEARCH_PARAMS,
    facets: { ...DEFAULT_FACET_FILTERS },
  },
  ...overrides,
});

describe("useSavedSearchWatchlist", () => {
  it("records initial baseline on first run when lastSeenKeys is absent", () => {
    const recordSavedSearchRun = vi.fn();
    const notifyInfo = vi.fn();
    const recipes = [makeRecipe()];
    const results = [makeResult("aaa"), makeResult("bbb")];

    const { result } = renderHook(() =>
      useSavedSearchWatchlist({
        savedSearches: recipes,
        results,
        loading: false,
        hasSearched: true,
        recordSavedSearchRun,
        notifyInfo,
      })
    );

    act(() => {
      result.current.activateSavedSearch("r1");
    });

    expect(recordSavedSearchRun).toHaveBeenCalledTimes(1);
    expect(recordSavedSearchRun).toHaveBeenCalledWith("r1", ["aaa", "bbb"]);
  });

  it("computes unseenKeys against lastSeenKeys and marks seen on demand", () => {
    const recordSavedSearchRun = vi.fn();
    const notifyInfo = vi.fn();
    const recipes = [makeRecipe({ lastSeenKeys: ["aaa"] })];
    const results = [makeResult("aaa"), makeResult("bbb")];

    const { result } = renderHook(() =>
      useSavedSearchWatchlist({
        savedSearches: recipes,
        results,
        loading: false,
        hasSearched: true,
        recordSavedSearchRun,
        notifyInfo,
      })
    );

    act(() => {
      result.current.activateSavedSearch("r1");
    });

    expect(result.current.hasSavedSearchBaseline).toBe(true);
    expect(result.current.unseenKeys?.has("bbb")).toBe(true);
    expect(result.current.unseenKeys?.has("aaa")).toBe(false);
    expect(result.current.existingSavedCollections).toEqual(["Sci-Fi"]);

    act(() => {
      result.current.handleMarkSavedSearchSeen();
    });
    expect(recordSavedSearchRun).toHaveBeenCalledWith("r1", ["aaa", "bbb"]);
    expect(notifyInfo).toHaveBeenCalledWith(
      'Marked "Dune Watch" results as seen'
    );

    act(() => {
      result.current.clearActiveSavedSearch();
    });
    expect(result.current.activeSavedSearch).toBeNull();
  });
});
