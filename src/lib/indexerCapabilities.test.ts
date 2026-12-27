import { describe, expect, it } from "vitest";

import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";
import type { Indexer } from "@/types/indexer";

import {
  getCapableIndexersForStructuredParams,
  getIndexerCapabilityBadges,
  indexerMatchesCapability,
  isSelectionMatchingCapable,
} from "./indexerCapabilities";

const movieTvIndexer: Indexer = {
  id: "torrentleech",
  name: "TorrentLeech",
  site_link: "https://tl.example",
  search_capabilities: {
    search: ["q"],
    "movie-search": ["q", "imdbid", "tmdbid", "year"],
    "tv-search": ["q", "imdbid", "tvdbid", "season", "ep"],
  },
};

const musicBookIndexer: Indexer = {
  id: "mam-red",
  name: "AudioBookHub",
  site_link: "https://abh.example",
  search_capabilities: {
    search: ["q"],
    "music-search": ["q", "artist", "album", "year"],
    "book-search": ["q", "author", "title", "year"],
  },
};

const plainIndexer: Indexer = {
  id: "plain",
  name: "Plain",
  site_link: "https://plain.example",
  search_capabilities: { search: ["q"] },
};

describe("indexerCapabilities", () => {
  it("matches capability filters accurately", () => {
    expect(indexerMatchesCapability(movieTvIndexer, "imdb")).toBe(true);
    expect(indexerMatchesCapability(movieTvIndexer, "tmdb")).toBe(true);
    expect(indexerMatchesCapability(movieTvIndexer, "tvdb")).toBe(true);
    expect(indexerMatchesCapability(movieTvIndexer, "tv")).toBe(true);
    expect(indexerMatchesCapability(movieTvIndexer, "music")).toBe(false);
    expect(indexerMatchesCapability(movieTvIndexer, "book")).toBe(false);

    expect(indexerMatchesCapability(musicBookIndexer, "music")).toBe(true);
    expect(indexerMatchesCapability(musicBookIndexer, "book")).toBe(true);
    expect(indexerMatchesCapability(musicBookIndexer, "imdb")).toBe(false);
    expect(indexerMatchesCapability(plainIndexer, "imdb")).toBe(false);
  });

  it("extracts badges and tooltip text", () => {
    const res = getIndexerCapabilityBadges(movieTvIndexer);
    expect(res.badges.map((b) => b.label)).toEqual([
      "IMDb",
      "TMDb",
      "TVDB",
      "TV",
    ]);
    expect(res.fullTooltip).toContain("movie-search: q, imdbid, tmdbid, year");
    expect(res.fullTooltip).toContain(
      "tv-search: q, imdbid, tvdbid, season, ep"
    );

    expect(getIndexerCapabilityBadges({ search_capabilities: null })).toEqual({
      badges: [],
      fullTooltip: "",
    });
  });

  it("computes capable indexers for structured search params", () => {
    const all = [movieTvIndexer, musicBookIndexer, plainIndexer];

    expect(
      getCapableIndexersForStructuredParams(all, {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "movie",
        imdbId: "tt0133093",
      }).capableIds
    ).toEqual(["torrentleech"]);

    expect(
      getCapableIndexersForStructuredParams(all, {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "music",
        artist: "Pink Floyd",
      }).capableIds
    ).toEqual(["mam-red"]);

    expect(
      getCapableIndexersForStructuredParams(all, {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "book",
        author: "Frank Herbert",
        title: "Dune",
      }).capableIds
    ).toEqual(["mam-red"]);

    expect(
      getCapableIndexersForStructuredParams([plainIndexer], {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "music",
        artist: "Pink Floyd",
      }).capableIds
    ).toEqual([]);
  });

  it("checks whether current selection matches capable indexers", () => {
    expect(
      isSelectionMatchingCapable(
        { searchMode: "selected", selectedIndexers: ["mam-red"] },
        ["mam-red"]
      )
    ).toBe(true);
    expect(
      isSelectionMatchingCapable(
        { searchMode: "all", selectedIndexers: ["mam-red"] },
        ["mam-red"]
      )
    ).toBe(false);
  });
});
