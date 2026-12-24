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
