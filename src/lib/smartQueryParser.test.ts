import { describe, expect, it } from "vitest";

import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";

import {
  extractMediaIdFromField,
  parseMediaUrl,
  parseSmartQuery,
} from "./smartQueryParser";

describe("smartQueryParser", () => {
  it("parses IMDb, TMDb movie/tv, TVDB URLs and bare tt IDs", () => {
    expect(
      parseMediaUrl("https://www.imdb.com/title/tt0133093/?ref_=fn_al")
    ).toMatchObject({
      provider: "imdb",
      id: "tt0133093",
      searchType: "movie",
      ambiguousMediaType: true,
      isUrl: true,
    });

    expect(parseMediaUrl("tt1375666")).toMatchObject({
      provider: "imdb",
      id: "tt1375666",
      ambiguousMediaType: true,
      isUrl: false,
    });

    expect(
      parseMediaUrl("https://www.themoviedb.org/movie/603-the-matrix")
    ).toMatchObject({
      provider: "tmdb",
      id: "603",
      searchType: "movie",
      ambiguousMediaType: false,
      isUrl: true,
    });

    expect(
      parseMediaUrl("https://www.themoviedb.org/tv/95396-severance")
    ).toMatchObject({
      provider: "tmdb",
      id: "95396",
      searchType: "tvsearch",
      ambiguousMediaType: false,
      isUrl: true,
    });

    expect(
      parseMediaUrl("https://thetvdb.com/dereferrer/series/81189")
    ).toMatchObject({
      provider: "tvdb",
      id: "81189",
      searchType: "tvsearch",
      ambiguousMediaType: false,
      isUrl: true,
    });
  });

  it("suggests TV episode and season tokens without rewriting input", () => {
    const ep = parseSmartQuery(
      "Severance S02E01",
      DEFAULT_STRUCTURED_SEARCH_PARAMS
    );
    expect(ep).toMatchObject({
      kind: "tv_episode",
      cleanedQuery: "Severance",
      nextParams: { searchType: "tvsearch", season: "2", ep: "1" },
    });

    const altEp = parseSmartQuery(
      "The Wire 1x05",
      DEFAULT_STRUCTURED_SEARCH_PARAMS
    );
    expect(altEp).toMatchObject({
      kind: "tv_episode",
      cleanedQuery: "The Wire",
      nextParams: { searchType: "tvsearch", season: "1", ep: "5" },
    });

    const season = parseSmartQuery(
      "Severance S02",
      DEFAULT_STRUCTURED_SEARCH_PARAMS
    );
    expect(season).toMatchObject({
      kind: "tv_season",
      cleanedQuery: "Severance",
      nextParams: { searchType: "tvsearch", season: "2", ep: "" },
    });
  });

  it("suggests movie year for trailing 4-digit years and skips bare year titles", () => {
    const dune = parseSmartQuery("Dune 2021", DEFAULT_STRUCTURED_SEARCH_PARAMS);
    expect(dune).toMatchObject({
      kind: "movie_year",
      cleanedQuery: "Dune",
      nextParams: { searchType: "movie", year: "2021" },
    });

    expect(
      parseSmartQuery("1984", DEFAULT_STRUCTURED_SEARCH_PARAMS)
    ).toBeNull();
    expect(parseSmartQuery("", DEFAULT_STRUCTURED_SEARCH_PARAMS)).toBeNull();
  });

  it("skips suggestions when conflicting structured fields are already set", () => {
    expect(
      parseSmartQuery("Severance S02E01", {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "tvsearch",
        season: "1",
      })
    ).toBeNull();

    expect(
      parseSmartQuery("Dune 2021", {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "movie",
        year: "2021",
      })
    ).toBeNull();
  });

  it("validates and extracts URLs in structured fields", () => {
    expect(
      extractMediaIdFromField("imdb", "https://www.imdb.com/title/tt0133093/")
    ).toEqual({ normalized: "tt0133093", valid: true });
    expect(extractMediaIdFromField("imdb", "not-an-id").valid).toBe(false);
    expect(
      extractMediaIdFromField(
        "tmdb",
        "https://www.themoviedb.org/movie/603-the-matrix"
      )
    ).toEqual({ normalized: "603", valid: true });
    expect(extractMediaIdFromField("tvdb", "abc").valid).toBe(false);
  });
});
