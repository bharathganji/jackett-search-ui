import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import * as searchUtils from "@/lib/searchUtils";
import type { JackettSearchResult } from "@/types/search";

import { useFilteredResults } from "./useFilteredResults";

const sampleResults: JackettSearchResult[] = [
  {
    Title: "Ubuntu 24.04 LTS Desktop",
    Link: "magnet:?xt=1",
    InfoHash: "1",
    Seeders: 50,
    Leechers: 5,
    Size: 4_000_000_000,
    IndexerId: "1337x",
    Year: 2024,
    Details: "https://example.com/1",
  },
  {
    Title: "Fedora 40 Workstation",
    Link: "magnet:?xt=2",
    InfoHash: "2",
    Seeders: 200,
    Leechers: 12,
    Size: 2_000_000_000,
    IndexerId: "yts",
    Year: 2024,
    Details: "https://example.com/2",
  },
];

describe("useFilteredResults", () => {
  it("filters by indexer, sorts by field, and passes skipSort: true to avoid double sorting", () => {
    const fuzzySpy = vi.spyOn(searchUtils, "advancedFuzzySearch");

    const { result } = renderHook(() =>
      useFilteredResults({
        results: sampleResults,
        filter: "",
        searchQuery: "linux",
        selectedIndexerFilters: ["1337x"],
        sortField: "Seeders",
        sortDirection: "desc",
      })
    );

    expect(result.current.totalResults).toBe(1);
    expect(result.current.sortedResults[0]?.IndexerId).toBe("1337x");
    expect(fuzzySpy).toHaveBeenCalledWith(expect.any(Array), "", "linux", {
      skipSort: true,
    });

    fuzzySpy.mockRestore();
  });
});
