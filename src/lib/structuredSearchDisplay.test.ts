import { describe, expect, it } from "vitest";

import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";

import {
  buildRecentEntryKey,
  formatRecentEntryLabel,
  formatStructuredSummary,
  getRecentEntryScopeBadges,
  getStructuredParamChips,
  hasActiveStructuredParams,
  recentEntryToUrlSearchState,
} from "./structuredSearchDisplay";

describe("structuredSearchDisplay", () => {
  it("formats structured summaries for ID-only TV and movie searches", () => {
    expect(
      formatStructuredSummary("", {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "tvsearch",
        imdbId: "tt0903747",
        season: "5",
        ep: "16",
      })
    ).toBe("TV · tt0903747 · S05E16");

    expect(
      formatStructuredSummary("", {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "movie",
        imdbId: "tt1375666",
        year: "2010",
      })
    ).toBe("Movies · tt1375666 · 2010");

    expect(
      formatStructuredSummary("Breaking Bad", {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "tvsearch",
        season: "5",
      })
    ).toBe("Breaking Bad (TV · S05)");
  });

  it("extracts active structured parameter chips", () => {
    const chips = getStructuredParamChips({
      ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
      searchType: "tvsearch",
      imdbId: "tt0903747",
      season: "5",
      ep: "16",
    });
    expect(chips.map((c) => `${c.label}:${c.value}`)).toEqual([
      "Mode:TV",
      "IMDb:tt0903747",
      "Season:5",
      "Ep:16",
    ]);
    expect(hasActiveStructuredParams(DEFAULT_STRUCTURED_SEARCH_PARAMS)).toBe(
      false
    );
    expect(
      hasActiveStructuredParams({
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "movie",
        imdbId: "tt1375666",
      })
    ).toBe(true);
  });

  it("builds distinct composite keys for differing scopes and formats badges", () => {
    const k1 = buildRecentEntryKey({
      query: "",
      structured: {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "tvsearch",
        imdbId: "tt0903747",
        season: "5",
      },
      categories: [5000],
    });
    const k2 = buildRecentEntryKey({
      query: "",
      structured: {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "tvsearch",
        imdbId: "tt0903747",
        season: "4",
      },
      categories: [5000],
    });
    expect(k1).not.toBe(k2);

    const entry = {
      query: "",
      structured: {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "movie" as const,
        imdbId: "tt1375666",
        year: "2010",
      },
      categories: [2000, 2040],
      indexers: ["1337x", "yts"],
    };
    expect(formatRecentEntryLabel(entry)).toBe("Movies · tt1375666 · 2010");
    expect(getRecentEntryScopeBadges(entry)).toEqual([
      "Movies",
      "Movies +1",
      "2 indexers",
    ]);

    const urlState = recentEntryToUrlSearchState(entry);
    expect(urlState.q).toBe("");
    expect(urlState.categories).toEqual([2000, 2040]);
    expect(urlState.indexers).toEqual(["1337x", "yts"]);
    expect(urlState.structured?.imdbId).toBe("tt1375666");
  });
});
