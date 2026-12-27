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

const snakeCaseMovieTvIndexer: Indexer = {
  id: "torrentleech-snake",
  name: "TorrentLeech (snake_case)",
  site_link: "https://tl-snake.example",
  search_capabilities: {
    search: ["q"],
    movie_search: ["q", "imdbid", "tmdbid", "year"],
    tv_search: ["q", "imdbid", "tvdbid", "season", "ep"],
  },
};

const snakeCaseMusicBookIndexer: Indexer = {
  id: "mam-red-snake",
  name: "AudioBookHub (snake_case)",
  site_link: "https://abh-snake.example",
  search_capabilities: {
    search: ["q"],
    music_search: ["q", "artist", "album", "year"],
    book_search: ["q", "author", "title", "year"],
  },
};

const nullCapsIndexer: Indexer = {
  id: "unknown-null",
  name: "Unknown Null Caps",
  site_link: "https://null.example",
  search_capabilities: null,
};

const undefinedCapsIndexer: Indexer = {
  id: "unknown-undefined",
  name: "Unknown Undefined Caps",
  site_link: "https://undefined.example",
};

const plainIndexer: Indexer = {
  id: "plain",
  name: "Plain",
  site_link: "https://plain.example",
  search_capabilities: { search: ["q"] },
};

describe("indexerCapabilities", () => {
  it("matches capability filters accurately for both snake_case and kebab-case payloads", () => {
    for (const movieTv of [snakeCaseMovieTvIndexer, movieTvIndexer]) {
      expect(indexerMatchesCapability(movieTv, "imdb")).toBe(true);
      expect(indexerMatchesCapability(movieTv, "tmdb")).toBe(true);
      expect(indexerMatchesCapability(movieTv, "tvdb")).toBe(true);
      expect(indexerMatchesCapability(movieTv, "tv")).toBe(true);
      expect(indexerMatchesCapability(movieTv, "music")).toBe(false);
      expect(indexerMatchesCapability(movieTv, "book")).toBe(false);
    }

    for (const musicBook of [snakeCaseMusicBookIndexer, musicBookIndexer]) {
      expect(indexerMatchesCapability(musicBook, "music")).toBe(true);
      expect(indexerMatchesCapability(musicBook, "book")).toBe(true);
      expect(indexerMatchesCapability(musicBook, "imdb")).toBe(false);
    }

    expect(indexerMatchesCapability(plainIndexer, "imdb")).toBe(false);
    expect(indexerMatchesCapability(nullCapsIndexer, "imdb")).toBe(false);
    expect(indexerMatchesCapability(undefinedCapsIndexer, "tv")).toBe(false);
  });

  it("extracts badges and tooltip text for both snake_case and kebab-case payloads", () => {
    const snakeRes = getIndexerCapabilityBadges(snakeCaseMovieTvIndexer);
    expect(snakeRes.badges.map((b) => b.label)).toEqual([
      "IMDb",
      "TMDb",
      "TVDB",
      "TV",
    ]);
    expect(snakeRes.fullTooltip).toContain(
      "movie_search: q, imdbid, tmdbid, year"
    );
    expect(snakeRes.fullTooltip).toContain(
      "tv_search: q, imdbid, tvdbid, season, ep"
    );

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
    expect(getIndexerCapabilityBadges({})).toEqual({
      badges: [],
      fullTooltip: "",
    });
  });

  it("computes capable indexers for snake_case and kebab-case structured search params", () => {
    const all = [
      snakeCaseMovieTvIndexer,
      movieTvIndexer,
      snakeCaseMusicBookIndexer,
      musicBookIndexer,
      plainIndexer,
    ];

    expect(
      getCapableIndexersForStructuredParams(all, {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "movie",
        imdbId: "tt0133093",
      }).capableIds
    ).toEqual(["torrentleech-snake", "torrentleech"]);

    expect(
      getCapableIndexersForStructuredParams(all, {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "tvsearch",
        tvdbId: "81189",
        season: "1",
        ep: "2",
      }).capableIds
    ).toEqual(["torrentleech-snake", "torrentleech"]);

    expect(
      getCapableIndexersForStructuredParams(all, {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "music",
        artist: "Pink Floyd",
      }).capableIds
    ).toEqual(["mam-red-snake", "mam-red"]);

    expect(
      getCapableIndexersForStructuredParams(all, {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "book",
        author: "Frank Herbert",
        title: "Dune",
      }).capableIds
    ).toEqual(["mam-red-snake", "mam-red"]);

    expect(
      getCapableIndexersForStructuredParams([plainIndexer], {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "music",
        artist: "Pink Floyd",
      }).capableIds
    ).toEqual([]);
  });

  it("treats indexers with null or undefined search_capabilities optimistically as capable", () => {
    const summary = getCapableIndexersForStructuredParams(
      [
        snakeCaseMovieTvIndexer,
        plainIndexer,
        nullCapsIndexer,
        undefinedCapsIndexer,
      ],
      {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "movie",
        imdbId: "tt0133093",
      }
    );

    expect(summary.capableIds).toEqual([
      "torrentleech-snake",
      "unknown-null",
      "unknown-undefined",
    ]);
    expect(summary.totalWithCapabilities).toBe(2);

    const onlyUnknown = getCapableIndexersForStructuredParams(
      [nullCapsIndexer, undefinedCapsIndexer],
      {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "book",
        author: "Frank Herbert",
      }
    );
    expect(onlyUnknown.capableIds).toEqual([
      "unknown-null",
      "unknown-undefined",
    ]);
    expect(onlyUnknown.totalWithCapabilities).toBe(0);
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
