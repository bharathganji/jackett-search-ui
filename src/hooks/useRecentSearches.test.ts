import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { useRecentSearches } from "./useRecentSearches";

describe("useRecentSearches", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("deduplicates case-insensitively, caps at 8 items, removes individual items, and clears all", () => {
    const { result } = renderHook(() => useRecentSearches());

    act(() => {
      result.current.addToRecentSearches("Ubuntu");
      result.current.addToRecentSearches("Fedora");
      result.current.addToRecentSearches("ubuntu"); // moves to front, replaces case
    });

    expect(result.current.recentSearches).toEqual(["ubuntu", "Fedora"]);

    act(() => {
      result.current.addToRecentSearches("Arch");
      result.current.addToRecentSearches("Debian");
      result.current.addToRecentSearches("Mint");
      result.current.addToRecentSearches("Alpine");
      result.current.addToRecentSearches("Gentoo");
      result.current.addToRecentSearches("NixOS");
      result.current.addToRecentSearches("OpenSUSE");
    });

    expect(result.current.recentSearches).toEqual([
      "OpenSUSE",
      "NixOS",
      "Gentoo",
      "Alpine",
      "Mint",
      "Debian",
      "Arch",
      "ubuntu",
    ]);

    act(() => {
      result.current.removeFromRecentSearches("DEBIAN");
    });
    expect(result.current.recentSearches).toEqual([
      "OpenSUSE",
      "NixOS",
      "Gentoo",
      "Alpine",
      "Mint",
      "Arch",
      "ubuntu",
    ]);

    act(() => {
      result.current.clearRecentSearches();
    });
    expect(result.current.recentSearches).toEqual([]);
  });

  it("migrates legacy string[] localStorage entries and persists search metadata", () => {
    localStorage.setItem(
      "jackett-recent-searches",
      JSON.stringify(["Legacy One", "Legacy Two"])
    );

    const { result } = renderHook(() => useRecentSearches());
    expect(result.current.recentSearches).toEqual(["Legacy One", "Legacy Two"]);

    act(() => {
      result.current.addToRecentSearches("Dune", {
        categories: [2000],
        indexers: ["1337x", "yts"],
      });
    });

    expect(result.current.recentSearches[0]).toBe("Dune");
    expect(result.current.recentEntries[0]?.categories).toEqual([2000]);
    expect(result.current.recentEntries[0]?.indexers).toEqual(["1337x", "yts"]);
  });

  it("persists ID-only structured searches and deduplicates by composite scope key", () => {
    const { result } = renderHook(() => useRecentSearches());

    act(() => {
      result.current.addToRecentSearches("", {
        structured: {
          searchType: "tvsearch",
          imdbId: "tt0903747",
          tmdbId: "",
          tvdbId: "",
          season: "5",
          ep: "16",
          year: "",
        },
        categories: [5040],
        indexers: ["1337x"],
      });
      result.current.addToRecentSearches("", {
        structured: {
          searchType: "tvsearch",
          imdbId: "tt0903747",
          tmdbId: "",
          tvdbId: "",
          season: "4",
          ep: "",
          year: "",
        },
        categories: [5040],
        indexers: ["1337x"],
      });
    });

    expect(result.current.recentEntries).toHaveLength(2);
    expect(result.current.recentEntries[0]?.structured?.season).toBe("4");
    expect(result.current.recentEntries[1]?.structured?.season).toBe("5");
    expect(result.current.recentSearches[1]).toBe("TV · tt0903747 · S05E16");

    // Removing by entry removes only that specific scope
    act(() => {
      result.current.removeFromRecentSearches(result.current.recentEntries[0]!);
    });
    expect(result.current.recentEntries).toHaveLength(1);
    expect(result.current.recentEntries[0]?.structured?.season).toBe("5");
  });
});
