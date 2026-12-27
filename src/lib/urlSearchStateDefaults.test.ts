import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_SORT_DIR,
  DEFAULT_SORT_FIELD,
  createDefaultUrlSearchState,
  readBootstrapUrlSearchState,
  stripUrlQueryParams,
} from "./urlSearchStateDefaults";

describe("urlSearchStateDefaults", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns default state and hasQueryParams=false for empty search strings", () => {
    const { state, hasQueryParams } = readBootstrapUrlSearchState("");
    expect(hasQueryParams).toBe(false);
    expect(state.q).toBe("");
    expect(state.sort).toBe(DEFAULT_SORT_FIELD);
    expect(state.dir).toBe(DEFAULT_SORT_DIR);
    expect(createDefaultUrlSearchState().facets.qualities).toEqual([]);
  });

  it("extracts bootstrap query, mode, and structured media IDs when search params are present", () => {
    const { state, hasQueryParams } = readBootstrapUrlSearchState(
      "?q=debian&mode=browse&imdb=tt0133093"
    );
    expect(hasQueryParams).toBe(true);
    expect(state.q).toBe("debian");
    expect(state.mode).toBe("browse");
    expect(state.sort).toBe("PublishDate");
    expect(state.structured?.imdbId).toBe("tt0133093");
  });

  it("parses indexers and categories synchronously for search and browse deep links", () => {
    const searchRes = readBootstrapUrlSearchState(
      "?q=dune&indexers=1337x,nyaasi&cat=2000,2045"
    );
    expect(searchRes.hasQueryParams).toBe(true);
    expect(searchRes.state.q).toBe("dune");
    expect(searchRes.state.indexers).toEqual(["1337x", "nyaasi"]);
    expect(searchRes.state.categories).toEqual([2000, 2045]);

    const browseRes = readBootstrapUrlSearchState(
      "?mode=browse&cat=5000&indexers=torrentleech"
    );
    expect(browseRes.hasQueryParams).toBe(true);
    expect(browseRes.state.mode).toBe("browse");
    expect(browseRes.state.indexers).toEqual(["torrentleech"]);
    expect(browseRes.state.categories).toEqual([5000]);
  });

  it("deduplicates and sanitizes invalid indexers and categories and enforces the 50-category cap", () => {
    const { state } = readBootstrapUrlSearchState(
      "?indexers=1337x,%20,1337x,nyaasi&cat=2000,-1,0,1.5,abc,2000,5000"
    );
    expect(state.indexers).toEqual(["1337x", "nyaasi"]);
    expect(state.categories).toEqual([2000, 5000]);

    const manyCats = Array.from({ length: 65 }, (_, i) =>
      String(1000 + i)
    ).join(",");
    const capped = readBootstrapUrlSearchState(`?cat=${manyCats}`);
    expect(capped.state.categories).toHaveLength(50);
    expect(capped.state.categories[0]).toBe(1000);
    expect(capped.state.categories[49]).toBe(1049);
  });

  it("strips URL query params via replaceState and no-ops without window", () => {
    expect(() => stripUrlQueryParams()).not.toThrow();

    const replaceState = vi.fn();
    vi.stubGlobal("window", {
      location: { pathname: "/", search: "?q=test", hash: "#top" },
      history: { replaceState },
    });
    stripUrlQueryParams();
    expect(replaceState).toHaveBeenCalledWith(null, "", "/#top");
  });
});
