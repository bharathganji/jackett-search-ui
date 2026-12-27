import { describe, expect, it } from "vitest";

import {
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  hasStructuredMediaId,
  hasStructuredSearchParams,
  normalizeImdbId,
  normalizePositiveIntString,
  normalizeStructuredSearchParams,
} from "./structuredSearch";

describe("structuredSearch", () => {
  it("normalizes IMDb IDs from strings, numbers, and URLs", () => {
    expect(normalizeImdbId(null)).toBe("");
    expect(normalizeImdbId(undefined)).toBe("");
    expect(normalizeImdbId("")).toBe("");
    expect(normalizeImdbId(0)).toBe("");
    expect(normalizeImdbId(-42)).toBe("");
    expect(normalizeImdbId(1234)).toBe("");
    expect(normalizeImdbId(133093)).toBe("tt0133093");
    expect(normalizeImdbId("tt0133093")).toBe("tt0133093");
    expect(normalizeImdbId("0000000")).toBe("");
    expect(normalizeImdbId("https://www.imdb.com/title/tt15239678/")).toBe(
      "tt15239678"
    );
    expect(normalizeImdbId("12345678901")).toBe("");
    expect(normalizeImdbId("not-an-id")).toBe("");
  });

  it("normalizes positive integer strings within bounds", () => {
    expect(normalizePositiveIntString(" 42 ", 1, 100)).toBe("42");
    expect(normalizePositiveIntString("0", 1, 100)).toBe("");
    expect(normalizePositiveIntString("101", 1, 100)).toBe("");
    expect(normalizePositiveIntString("12.5", 1, 100)).toBe("");
    expect(normalizePositiveIntString("abc", 1, 100)).toBe("");
  });

  it("normalizes structured search params and checks predicates", () => {
    expect(normalizeStructuredSearchParams(null)).toEqual(
      DEFAULT_STRUCTURED_SEARCH_PARAMS
    );

    const normalized = normalizeStructuredSearchParams({
      searchType: "tvsearch",
      imdbId: "133093",
      tmdbId: "693134",
      tvdbId: "invalid",
      season: "01",
      ep: "05",
      year: "2024",
    });
    expect(normalized).toEqual({
      searchType: "tvsearch",
      imdbId: "tt0133093",
      tmdbId: "693134",
      tvdbId: "",
      season: "1",
      ep: "5",
      year: "2024",
      artist: "",
      album: "",
      author: "",
      title: "",
    });

    expect(hasStructuredMediaId(DEFAULT_STRUCTURED_SEARCH_PARAMS)).toBe(false);
    expect(hasStructuredMediaId({ imdbId: "tt0133093" })).toBe(true);
    expect(hasStructuredMediaId({ tmdbId: "550" })).toBe(true);
    expect(hasStructuredMediaId({ tvdbId: "81189" })).toBe(true);

    expect(hasStructuredSearchParams(DEFAULT_STRUCTURED_SEARCH_PARAMS)).toBe(
      false
    );
    expect(hasStructuredSearchParams({ searchType: "movie" })).toBe(true);
    expect(hasStructuredSearchParams({ year: "2020" })).toBe(true);
  });
});
