import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { useRecentSearches } from "./useRecentSearches";

describe("useRecentSearches", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("deduplicates case-insensitively, caps at 5 items, removes individual items, and clears all", () => {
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
    });

    expect(result.current.recentSearches).toEqual([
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
});
