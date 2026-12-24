import { describe, expect, it } from "vitest";

import {
  buildRecentEntryKey,
  formatRecentEntryLabel,
  hasActiveStructuredParams,
  recentEntryToUrlSearchState,
} from "./recentSearchHelpers";

describe("recentSearchHelpers", () => {
  it("detects active structured params and formats labels/keys", () => {
    expect(hasActiveStructuredParams(null)).toBe(false);
    expect(
      hasActiveStructuredParams({
        searchType: "tvsearch",
        imdbId: "",
        tmdbId: "",
        tvdbId: "",
        season: "1",
        ep: "2",
        year: "",
      })
    ).toBe(true);

    const entry = {
      query: "",
      structured: {
        searchType: "tvsearch" as const,
        imdbId: "tt0133093",
        tmdbId: "",
        tvdbId: "",
        season: "1",
        ep: "2",
        year: "",
      },
      categories: [5000],
      indexers: ["trackera"],
    };

    expect(formatRecentEntryLabel(entry)).toContain("tt0133093");
    expect(buildRecentEntryKey(entry)).toContain("imdb=tt0133093");
    const urlState = recentEntryToUrlSearchState(entry);
    expect(urlState.categories).toEqual([5000]);
    expect(urlState.indexers).toEqual(["trackera"]);
  });
});
