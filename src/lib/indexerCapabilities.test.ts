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
  id: "ptp-snake",
  name: "PTP Snake",
  site_link: "https://ptp.example",
  search_capabilities: {
    search: ["q"],
    movie_search: ["q", "imdbid", "tmdbid", "year"],
    tv_search: ["q", "imdbid", "tvdbid", "season", "ep"],
  },
};

const snakeCaseMusicBookIndexer: Indexer = {
  id: "mam-snake",
  name: "MAM Snake",
  site_link: "https://mam.example",
  search_capabilities: {
    search: ["q"],
    music_search: ["q", "artist", "album", "year"],
    book_search: ["q", "author", "title", "year"],
  },
};

const unknownCapsNullIndexer: Indexer = {
  id: "unknown-null",
  name: "Unknown Null",
  site_link: "https://unknown-null.example",
  search_capabilities: null,
};

const unknownCapsUndefinedIndexer: Indexer = {
  id: "unknown-undefined",
  name: "Unknown Undefined",
  site_link: "https://unknown-undefined.example",
};

const plainIndexer: Indexer = {
  id: "plain",
  name: "Plain",
  site_link: "https://plain.example",
  search_capabilities: { search: ["q"] },
};

describe("indexerCapabilities", () => {
  it("matches capability filters for both snake_case and kebab-case keys", () => {
    for (const idx of [movieTvIndexer, snakeCaseMovieTvIndexer]) {
      expect(indexerMatchesCapability(idx, "imdb")).toBe(true);
      expect(indexerMatchesCapability(idx, "tmdb")).toBe(true);
      expect(indexerMatchesCapability(idx, "tvdb")).toBe(true);
      expect(indexerMatchesCapability(idx, "tv")).toBe(true);
      expect(indexerMatchesCapability(idx, "music")).toBe(false);
      expect(indexerMatchesCapability(idx, "book")).toBe(false);
    }

    for (const idx of [musicBookIndexer, snakeCaseMusicBookIndexer]) {
      expect(indexerMatchesCapability(idx, "music")).toBe(true);
      expect(indexerMatchesCapability(idx, "book")).toBe(true);
      expect(indexerMatchesCapability(idx, "imdb")).toBe(false);
    }

    expect(indexerMatchesCapability(plainIndexer, "imdb")).toBe(false);
    expect(indexerMatchesCapability(unknownCapsNullIndexer, "imdb")).toBe(
      false
    );
    expect(indexerMatchesCapability(unknownCapsUndefinedIndexer, "tv")).toBe(
      false
    );
  });

  it("extracts badges and tooltip text for snake_case, kebab-case, and null capabilities", () => {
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

    expect(getIndexerCapabilityBadges(unknownCapsNullIndexer)).toEqual({
      badges: [],
      fullTooltip: "",
    });
    expect(getIndexerCapabilityBadges(unknownCapsUndefinedIndexer)).toEqual({
      badges: [],
      fullTooltip: "",
    });
  });

  it("computes capable indexers for snake_case and kebab-case payloads", () => {
    const all = [
      movieTvIndexer,
      snakeCaseMovieTvIndexer,
      musicBookIndexer,
      snakeCaseMusicBookIndexer,
      plainIndexer,
    ];

    expect(
      getCapableIndexersForStructuredParams(all, {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "movie",
        imdbId: "tt0133093",
      }).capableIds
    ).toEqual(["torrentleech", "ptp-snake"]);

    expect(
      getCapableIndexersForStructuredParams(all, {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "music",
        artist: "Pink Floyd",
      }).capableIds
    ).toEqual(["mam-red", "mam-snake"]);

    expect(
      getCapableIndexersForStructuredParams(all, {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "book",
        author: "Frank Herbert",
        title: "Dune",
      }).capableIds
    ).toEqual(["mam-red", "mam-snake"]);

    expect(
      getCapableIndexersForStructuredParams([plainIndexer], {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "music",
        artist: "Pink Floyd",
      }).capableIds
    ).toEqual([]);
  });

  it("treats null and undefined search_capabilities optimistically as capable", () => {
    const summary = getCapableIndexersForStructuredParams(
      [
        snakeCaseMovieTvIndexer,
        unknownCapsNullIndexer,
        unknownCapsUndefinedIndexer,
        plainIndexer,
      ],
      {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "movie",
        imdbId: "tt0133093",
      }
    );

    expect(summary.capableIds).toEqual([
      "ptp-snake",
      "unknown-null",
      "unknown-undefined",
    ]);
    expect(summary.totalWithCapabilities).toBe(2);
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
