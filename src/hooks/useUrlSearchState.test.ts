import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";

import {
  type UrlSearchState,
  parseUrlSearchState,
  serializeUrlSearchState,
  stripUrlQueryParams,
  useUrlSearchState,
} from "./useUrlSearchState";

describe("useUrlSearchState serialization and parsing", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("omits default values to keep clean shareable URLs", () => {
    const defaultState: UrlSearchState = {
      q: "ubuntu",
      indexers: [],
      categories: [],
      fi: [],
      f: "",
      sort: "Seeders",
      dir: "desc",
      facets: DEFAULT_FACET_FILTERS,
    };

    expect(serializeUrlSearchState(defaultState)).toBe("?q=ubuntu");
  });

  it("serializes and parses all search, category, sort, and structured facet parameters", () => {
    const fullState: UrlSearchState = {
      q: "dune",
      indexers: ["1337x", "yts"],
      categories: [2000, 5000],
      fi: ["1337x"],
      f: "2160p",
      sort: "PublishDate",
      dir: "asc",
      qualityPreset: "balanced_1080p",
      structured: {
        searchType: "search",
        imdbId: "",
        tmdbId: "",
        tvdbId: "",
        season: "",
        ep: "",
        year: "",
        artist: "",
        album: "",
        author: "",
        title: "",
      },
      facets: {
        ...DEFAULT_FACET_FILTERS,
        hideDead: true,
        minSeeders: 20,
        sizePreset: "gt10",
        qualities: ["2160p", "1080p"],
        codecs: ["HEVC"],
        sources: ["BluRay"],
        hdr: ["DV"],
        year: 2024,
        freeleechOnly: true,
      },
    };

    const qs = serializeUrlSearchState(fullState);
    const parsed = parseUrlSearchState(qs);

    expect(parsed).toEqual(fullState);
  });

  it("falls back safely on invalid sort, direction, category, or numeric params", () => {
    const parsed = parseUrlSearchState(
      "?q=test&sort=InvalidField&dir=sideways&cat=0,-5,abc,2000,2045&minSeeds=-5&year=abcd&size=giant&qtags=8k,1080p&codecs=divx,HEVC"
    );

    expect(parsed.q).toBe("test");
    expect(parsed.sort).toBe("Seeders");
    expect(parsed.dir).toBe("desc");
    expect(parsed.categories).toEqual([2000, 2045]);
    expect(parsed.facets.minSeeders).toBeNull();
    expect(parsed.facets.year).toBeNull();
    expect(parsed.facets.sizePreset).toBeNull();
    expect(parsed.facets.qualities).toEqual(["1080p"]);
    expect(parsed.facets.codecs).toEqual(["HEVC"]);
  });

  it("parses and serializes mode=browse and defaults sort to PublishDate desc", () => {
    const parsed = parseUrlSearchState("?mode=browse&cat=2000");
    expect(parsed.mode).toBe("browse");
    expect(parsed.q).toBe("");
    expect(parsed.categories).toEqual([2000]);
    expect(parsed.sort).toBe("PublishDate");
    expect(parsed.dir).toBe("desc");

    const qs = serializeUrlSearchState(parsed);
    expect(qs).toContain("mode=browse");
    expect(qs).toContain("cat=2000");
  });

  it("strips query parameters via replaceState while preserving pathname and hash", () => {
    window.history.replaceState({}, "", "/search?q=ubuntu&cat=2000#results");
    const replaceSpy = vi.spyOn(window.history, "replaceState");

    stripUrlQueryParams();

    expect(replaceSpy).toHaveBeenCalledWith(null, "", "/search#results");
    expect(window.location.search).toBe("");
    expect(window.location.hash).toBe("#results");

    // No-op when query string is already empty
    replaceSpy.mockClear();
    stripUrlQueryParams();
    expect(replaceSpy).not.toHaveBeenCalled();
  });

  it("suppresses pushState/replaceState writes and cancels pending debounced writes when suppressWrites is true", () => {
    vi.useFakeTimers();
    const pushSpy = vi.spyOn(window.history, "pushState");
    const replaceSpy = vi.spyOn(window.history, "replaceState");

    const { result, rerender } = renderHook(
      ({ suppressWrites }: { suppressWrites: boolean }) =>
        useUrlSearchState({ onPopState: vi.fn(), suppressWrites }),
      { initialProps: { suppressWrites: false } }
    );

    // Schedule a debounced replace write, then enable suppression before it fires
    act(() => {
      result.current.writeUrlState(
        parseUrlSearchState("?q=ubuntu&f=1080p"),
        "replace",
        300
      );
    });
    rerender({ suppressWrites: true });
    vi.advanceTimersByTime(500);
    expect(replaceSpy).not.toHaveBeenCalled();

    // Direct push and replace writes are also suppressed
    act(() => {
      result.current.writeUrlState(parseUrlSearchState("?q=secret"), "push");
      result.current.writeUrlState(
        parseUrlSearchState("?q=secret&sort=Size"),
        "replace"
      );
    });
    expect(pushSpy).not.toHaveBeenCalled();
    expect(replaceSpy).not.toHaveBeenCalled();
    expect(window.location.search).toBe("");

    vi.useRealTimers();
  });
});
