import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";
import type { JackettSearchResult } from "@/types/search";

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

  it("blocks automatic first-run baseline on failed indexers, stream error, cancellation, and loading, then records automatically on healthy retry", () => {
    const recordSavedSearchRun = vi.fn();
    const notifyInfo = vi.fn();
    const recipes = [makeRecipe()];
    const partialResults = [makeResult("aaa")];
    const fullResults = [makeResult("aaa"), makeResult("bbb")];

    type Props = {
      results: JackettSearchResult[];
      loading: boolean;
      error: string | null;
      indexerStatuses: Record<
        string,
        {
          indexerId: string;
          status: "pending" | "complete" | "empty" | "failed" | "cancelled";
          resultCount: number;
          error?: string;
        }
      >;
    };

    const { result, rerender } = renderHook(
      (props: Props) =>
        useSavedSearchWatchlist({
          savedSearches: recipes,
          results: props.results,
          loading: props.loading,
          hasSearched: true,
          error: props.error,
          indexerStatuses: props.indexerStatuses,
          recordSavedSearchRun,
          notifyInfo,
        }),
      {
        initialProps: {
          results: partialResults,
          loading: true,
          error: null,
          indexerStatuses: {
            "1337x": { indexerId: "1337x", status: "complete", resultCount: 1 },
            yts: { indexerId: "yts", status: "pending", resultCount: 0 },
          },
        } as Props,
      }
    );

    act(() => {
      result.current.activateSavedSearch("r1");
    });
    expect(result.current.canMarkSavedSearchSeen).toBe(false);
    expect(recordSavedSearchRun).not.toHaveBeenCalled();

    // First run finishes with a failed indexer -> no baseline recorded, info notice shown
    rerender({
      results: partialResults,
      loading: false,
      error: null,
      indexerStatuses: {
        "1337x": { indexerId: "1337x", status: "complete", resultCount: 1 },
        yts: {
          indexerId: "yts",
          status: "failed",
          resultCount: 0,
          error: "Timeout",
        },
      },
    });
    expect(result.current.canMarkSavedSearchSeen).toBe(false);
    expect(recordSavedSearchRun).not.toHaveBeenCalled();
    expect(notifyInfo).toHaveBeenCalledWith(
      expect.stringContaining('Baseline not recorded for "Dune Watch"')
    );

    // Stream error also blocks baseline
    rerender({
      results: partialResults,
      loading: false,
      error: "Stream disconnected",
      indexerStatuses: {
        "1337x": { indexerId: "1337x", status: "complete", resultCount: 1 },
      },
    });
    expect(result.current.canMarkSavedSearchSeen).toBe(false);
    expect(recordSavedSearchRun).not.toHaveBeenCalled();

    // User cancellation also blocks baseline
    rerender({
      results: partialResults,
      loading: false,
      error: null,
      indexerStatuses: {
        "1337x": { indexerId: "1337x", status: "complete", resultCount: 1 },
        yts: { indexerId: "yts", status: "cancelled", resultCount: 0 },
      },
    });
    expect(result.current.canMarkSavedSearchSeen).toBe(false);
    expect(recordSavedSearchRun).not.toHaveBeenCalled();

    // Retry failed indexers succeeds cleanly -> baseline automatically recorded
    rerender({
      results: fullResults,
      loading: false,
      error: null,
      indexerStatuses: {
        "1337x": { indexerId: "1337x", status: "complete", resultCount: 1 },
        yts: { indexerId: "yts", status: "complete", resultCount: 1 },
      },
    });
    expect(result.current.canMarkSavedSearchSeen).toBe(true);
    expect(recordSavedSearchRun).toHaveBeenCalledTimes(1);
    expect(recordSavedSearchRun).toHaveBeenCalledWith("r1", ["aaa", "bbb"]);
  });

  it("blocks manual handleMarkSavedSearchSeen during unhealthy or loading runs", () => {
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
        error: null,
        indexerStatuses: {
          "1337x": { indexerId: "1337x", status: "complete", resultCount: 2 },
          yts: { indexerId: "yts", status: "failed", resultCount: 0 },
        },
        recordSavedSearchRun,
        notifyInfo,
      })
    );

    act(() => {
      result.current.activateSavedSearch("r1");
    });

    expect(result.current.canMarkSavedSearchSeen).toBe(false);

    act(() => {
      result.current.handleMarkSavedSearchSeen();
    });

    expect(recordSavedSearchRun).not.toHaveBeenCalled();
    expect(notifyInfo).not.toHaveBeenCalled();
  });
});
