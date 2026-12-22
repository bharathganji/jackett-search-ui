import { describe, expect, it, vi } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import type { JackettSearchResult } from "@/types/search";

import { testData } from "../test-data";
import {
  advancedFuzzySearch,
  compareSearchResults,
  filterValidSearchResults,
  formatRelativeAge,
  getRowId,
  matchesStructuredFacets,
  normalizeSearchResult,
  tokenizeHighlight,
} from "./searchUtils";

// Type assertion for test data to match interface
const typedTestData = testData as JackettSearchResult[];

describe("advancedFuzzySearch", () => {
  // Test single keyword searches
  describe("Single keyword searches", () => {
    it.each([
      ["Batman", 1], // Should find many Batman results
      ["Ninja", 1], // Should find Ninja vs Yakuza results
      ["Yakuza", 1], // Should find Yakuza League results
      ["2025", 1], // Should find 2025 releases
      ["1080p", 1], // Should find 1080p quality
      ["BluRay", 1], // Should find BluRay or similar releases
      ["WEB", 1], // Should find WEB-DL or WEBRip releases
      ["Begins", 1], // Should find Batman Begins
      ["Dark", 1], // Should find Dark Knight
      ["Returns", 1], // Should find Batman Returns
    ])('should find results for keyword "%s"', (keyword, minExpected) => {
      const results = advancedFuzzySearch(typedTestData, keyword);
      expect(results.length).toBeGreaterThanOrEqual(minExpected);
      // For abbreviations and variations, just verify we got results
      // Variations like "BluRay" matching "bdrip" are acceptable
    });
  });

  // Test multi-keyword searches
  describe("Multi-keyword searches", () => {
    it.each([
      ["Batman Ninja", 1], // Should find Batman Ninja vs Yakuza
      ["Batman 2025", 1], // Should find Batman 2025 releases
      ["Ninja Yakuza", 1], // Should find Ninja vs Yakuza
      ["Batman 1080p", 1], // Should find Batman 1080p
      ["Batman BluRay", 1], // Should find Batman BluRay
      ["Dark Knight", 1], // Should find Dark Knight
      ["Batman Begins", 1], // Should find Batman Begins
      ["Yakuza League", 1], // Should find Yakuza League
      ["2025 1080p", 1], // Should find 2025 1080p releases
      ["WEB x265", 1], // Should find WEB or x265
    ])('should find results for keywords "%s"', (keywords, minExpected) => {
      const results = advancedFuzzySearch(typedTestData, keywords);
      expect(results.length).toBeGreaterThanOrEqual(minExpected);
      // Verify we got results - abbreviations may match variations
      // e.g., "BluRay" can match "bdrip", "WEB" can match "webrip"
    });
  });

  // Test specific title searches
  describe("Specific title searches", () => {
    it("should find exact title match for Batman Ninja vs Yakuza League", () => {
      const results = advancedFuzzySearch(
        typedTestData,
        "Batman Ninja vs Yakuza"
      );
      expect(results.length).toBeGreaterThan(0);
      expect(results[0]?.Title).toContain("Batman");
      expect(results[0]?.Title).toContain("Ninja");
      expect(results[0]?.Title).toContain("Yakuza");
    });

    it("should find Batman Begins results", () => {
      const results = advancedFuzzySearch(typedTestData, "Batman Begins");
      expect(results.length).toBeGreaterThan(0);
      results.forEach((result) => {
        expect(result.Title.toLowerCase()).toContain("batman");
        expect(result.Title.toLowerCase()).toContain("begins");
      });
    });

    it("should find The Batman 2022 results", () => {
      const results = advancedFuzzySearch(typedTestData, "The Batman 2022");
      expect(results.length).toBeGreaterThan(0);
      results.forEach((result) => {
        expect(result.Title.toLowerCase()).toContain("batman");
        expect(result.Title.toLowerCase()).toContain("2022");
      });
    });

    it("should find Dark Knight results", () => {
      const results = advancedFuzzySearch(typedTestData, "Dark Knight");
      expect(results.length).toBeGreaterThan(0);
      results.forEach((result) => {
        const titleLower = result.Title.toLowerCase();
        const hasDarkOrKnight =
          titleLower.includes("dark") || titleLower.includes("knight");
        expect(hasDarkOrKnight).toBe(true);
      });
    });
  });

  // Test quality/format searches
  describe("Quality and format searches", () => {
    it.each([
      ["2160p", 1],
      ["UHD", 1],
      ["HEVC", 1],
      ["x265", 1],
      ["BluRay", 1],
      ["WEB-DL", 1],
      ["1080p", 1],
      ["720p", 1],
    ])('should find results for quality/format "%s"', (format, minExpected) => {
      const results = advancedFuzzySearch(typedTestData, format);
      expect(results.length).toBeGreaterThanOrEqual(minExpected);
    });
  });

  // Test year searches
  describe("Year searches", () => {
    it.each([
      ["2025", 1],
      ["2022", 1],
      ["2005", 1],
      ["1989", 1],
      ["1968", 1],
    ])('should find results for year "%s"', (year, minExpected) => {
      const results = advancedFuzzySearch(typedTestData, year);
      expect(results.length).toBeGreaterThanOrEqual(minExpected);
    });
  });

  // Test partial word matches (real-world user typos/abbreviations)
  describe("Partial word matches", () => {
    it.each([
      ["bat", 1], // Partial "Batman"
      ["nin", 1], // Partial "Ninja"
      ["yak", 1], // Partial "Yakuza"
      ["blu", 1], // Partial "BluRay"
      ["web", 1], // Partial "WEB-DL"
      ["dar", 1], // Partial "Dark"
      ["kni", 1], // Partial "Knight"
      ["beg", 1], // Partial "Begins"
      ["ret", 1], // Partial "Returns"
      ["adv", 1], // Partial "Adventures"
    ])(
      'should find results for partial keyword "%s"',
      (partial, minExpected) => {
        const results = advancedFuzzySearch(typedTestData, partial);
        expect(results.length).toBeGreaterThanOrEqual(minExpected);
      }
    );
  });

  // Test real-world user searches with partial words
  describe("Real-world partial multi-word searches", () => {
    it.each([
      ["bat sea", 1], // "batman season" abbreviated
      ["nin yak", 1], // "ninja yakuza" abbreviated
      ["bat 1080", 1], // "batman 1080p"
      ["s01 1080", 1], // "season 01 1080p"
      ["bat beg", 1], // "batman begins"
      ["dar kni", 1], // "dark knight"
      ["blu ray", 1], // "bluray" with space
      ["web dl", 1], // "web-dl" with space
      ["bat 2025", 1], // "batman 2025"
      ["yak lea", 1], // "yakuza league"
    ])(
      'should find results for abbreviated search "%s"',
      (abbreviated, minExpected) => {
        const results = advancedFuzzySearch(typedTestData, abbreviated);
        expect(results.length).toBeGreaterThanOrEqual(minExpected);
      }
    );
  });

  // Test edge cases
  describe("Edge cases", () => {
    it("should return all results for empty filter", () => {
      const results = advancedFuzzySearch(typedTestData, "");
      expect(results.length).toBe(typedTestData.length);
    });

    it("should never filter out results when filter is empty, even if scoringQuery is provided", () => {
      const resultsWithQuery = advancedFuzzySearch(typedTestData, "", "Batman");
      expect(resultsWithQuery.length).toBe(typedTestData.length);

      const resultsWithNonExistent = advancedFuzzySearch(
        typedTestData,
        "",
        "TotallyNonExistentQueryXYZ123"
      );
      expect(resultsWithNonExistent.length).toBe(typedTestData.length);
    });

    it("should filter results only when filter string is explicitly non-empty", () => {
      const filtered = advancedFuzzySearch(typedTestData, "1080p", "Batman");
      expect(filtered.length).toBeLessThan(typedTestData.length);
      expect(filtered.length).toBeGreaterThan(0);
    });

    it("should return empty array for non-matching search", () => {
      const results = advancedFuzzySearch(typedTestData, "XYZ123NonExistent");
      expect(results.length).toBe(0);
    });

    it("should be case-insensitive", () => {
      const resultsLower = advancedFuzzySearch(typedTestData, "batman");
      const resultsUpper = advancedFuzzySearch(typedTestData, "BATMAN");
      const resultsMixed = advancedFuzzySearch(typedTestData, "BaTmAn");

      expect(resultsLower.length).toBe(resultsUpper.length);
      expect(resultsLower.length).toBe(resultsMixed.length);
    });

    it("should handle multiple spaces between keywords", () => {
      const results1 = advancedFuzzySearch(typedTestData, "Batman Ninja");
      const results2 = advancedFuzzySearch(typedTestData, "Batman  Ninja");
      const results3 = advancedFuzzySearch(typedTestData, "Batman   Ninja");

      expect(results1.length).toBe(results2.length);
      expect(results1.length).toBe(results3.length);
    });

    it("should handle leading and trailing spaces", () => {
      const results1 = advancedFuzzySearch(typedTestData, "Batman Ninja");
      const results2 = advancedFuzzySearch(typedTestData, "  Batman Ninja  ");
      const results3 = advancedFuzzySearch(typedTestData, " Batman Ninja ");

      expect(results1.length).toBe(results2.length);
      expect(results1.length).toBe(results3.length);
    });

    it("should handle special characters in search", () => {
      const results = advancedFuzzySearch(typedTestData, "WEB-DL");
      expect(results.length).toBeGreaterThan(0);
      results.forEach((result) => {
        expect(result.Title.toLowerCase()).toContain("web");
      });
    });
  });

  // Test year, details, and indexer fallback matching
  describe("Year, Details, and IndexerId field matching", () => {
    const yearResults: JackettSearchResult[] = [
      {
        Title: "Some.Other.Movie.2010.1080p.WEB-DL",
        Link: "testing",
        Size: 1000000000,
        Seeders: 10,
        Leechers: null,
        InfoHash: null,
        IndexerId: "1337x",
        Year: 2005,
        Details: "Action movie",
      },
      {
        Title: "Another.Film.2015.1080p.BluRay",
        Link: "testing",
        Size: 2000000000,
        Seeders: 5,
        Leechers: null,
        InfoHash: null,
        IndexerId: "rarbg",
        Year: null,
        Details: "Drama film",
      },
      {
        Title: "Third.Title.2018.720p.WEBRip",
        Link: "testing",
        Size: 800000000,
        Seeders: 20,
        Leechers: null,
        InfoHash: null,
        IndexerId: "1337x",
        Year: 2005,
        Details: "Comedy show with special details about 2005 release",
      },
    ];

    it("should match Year field when year is searched even if title lacks the year", () => {
      const results = advancedFuzzySearch(yearResults, "2005");
      expect(results.length).toBeGreaterThanOrEqual(1);
      const matched = results.filter((r) => r.Year === 2005);
      expect(matched.length).toBeGreaterThanOrEqual(1);
    });

    it("should match Details field when details term is searched", () => {
      const results = advancedFuzzySearch(yearResults, "special");
      expect(results.length).toBeGreaterThanOrEqual(1);
      results.forEach((result) => {
        expect(result.Details.toLowerCase()).toContain("special");
      });
    });

    it("should match IndexerId field when indexer is searched", () => {
      const results = advancedFuzzySearch(yearResults, "rarbg");
      expect(results.length).toBeGreaterThanOrEqual(1);
      results.forEach((result) => {
        expect(result.IndexerId.toLowerCase()).toContain("rarbg");
      });
    });

    it("should prioritize Title matches over Year/Details matches", () => {
      const mixedResults: JackettSearchResult[] = [
        {
          Title: "Batman 2005",
          Link: "testing",
          Size: 1000000000,
          Seeders: 10,
          Leechers: null,
          InfoHash: null,
          IndexerId: "1337x",
          Year: null,
          Details: "",
        },
        {
          Title: "Unrelated.Title",
          Link: "testing",
          Size: 2000000000,
          Seeders: 100,
          Leechers: null,
          InfoHash: null,
          IndexerId: "1337x",
          Year: 2005,
          Details: "2005 story",
        },
      ];

      const results = advancedFuzzySearch(mixedResults, "Batman 2005");
      expect(results.length).toBeGreaterThan(0);
      expect(results[0]?.Title).toBe("Batman 2005");
    });
  });

  // Test result ordering
  describe("Result ordering", () => {
    it("should prioritize exact matches over fuzzy matches", () => {
      const results = advancedFuzzySearch(typedTestData, "Batman");
      expect(results.length).toBeGreaterThan(0);
      // First result should have exact match
      expect(results[0]?.Title.toLowerCase()).toContain("batman");
    });

    it("should return consistent results for same query", () => {
      const results1 = advancedFuzzySearch(typedTestData, "Batman Ninja");
      const results2 = advancedFuzzySearch(typedTestData, "Batman Ninja");

      expect(results1.length).toBe(results2.length);
      expect(results1.map((r) => r.Title)).toEqual(
        results2.map((r) => r.Title)
      );
    });
  });

  // Test abbreviations and partial words (real-world user input)
  describe("Abbreviations and partial words", () => {
    it.each([
      ["720", 1], // "720p" without 'p'
      ["1080", 1], // "1080p" without 'p'
      ["2160", 1], // "2160p" without 'p'
      ["4k", 1], // "4K" resolution
      ["multi", 1], // "multiple" abbreviated
      ["dub", 1], // "dubbed" or "dual" abbreviated
      ["eng", 1], // "english" abbreviated
      ["sub", 1], // "subtitle" abbreviated
      ["web", 1], // "web-dl" or "webrip" abbreviated
      ["bluray", 1], // "bluray" or "blu-ray"
      ["remux", 1], // "remux" format
      ["x265", 1], // "x265" codec
      ["x264", 1], // "x264" codec
      ["hevc", 1], // "hevc" codec
      ["aac", 1], // "aac" audio
      ["ac3", 1], // "ac3" audio
      ["dts", 1], // "dts" audio
      ["hdr", 1], // "hdr" video
      ["dv", 1], // "dolby vision"
    ])('should find results for abbreviation "%s"', (abbrev, minExpected) => {
      const results = advancedFuzzySearch(typedTestData, abbrev);
      expect(results.length).toBeGreaterThanOrEqual(minExpected);
    });
  });

  // Test case sensitivity with abbreviations
  describe("Case sensitivity with abbreviations", () => {
    it.each([
      ["720", "720P", "720p"],
      ["1080", "1080P", "1080p"],
      ["MULTI", "Multi", "multi"],
      ["DUB", "Dub", "dub"],
      ["ENG", "Eng", "eng"],
      ["WEB", "Web", "web"],
      ["BLURAY", "BluRay", "bluray"],
      ["HEVC", "Hevc", "hevc"],
      ["X265", "X265", "x265"],
    ])(
      'should find same results for "%s", "%s", "%s" (case insensitive)',
      (lower, mixed, upper) => {
        const resultsLower = advancedFuzzySearch(typedTestData, lower);
        const resultsMixed = advancedFuzzySearch(typedTestData, mixed);
        const resultsUpper = advancedFuzzySearch(typedTestData, upper);

        expect(resultsLower.length).toBe(resultsMixed.length);
        expect(resultsLower.length).toBe(resultsUpper.length);
      }
    );
  });

  // Test multi-word searches with abbreviations
  describe("Multi-word searches with abbreviations", () => {
    it.each([
      ["bat 720", 1], // "batman 720p"
      ["bat 1080", 1], // "batman 1080p"
      ["bat multi", 1], // "batman multiple"
      ["bat dub", 1], // "batman dubbed/dual"
      ["bat web", 1], // "batman web-dl"
      ["bat bluray", 1], // "batman bluray"
      ["bat x265", 1], // "batman x265"
      ["bat hevc", 1], // "batman hevc"
      ["ninja 720", 1], // "ninja 720p"
      ["ninja dub", 1], // "ninja dubbed"
      ["dark 1080", 1], // "dark 1080p"
      ["bat begins", 1], // "batman begins"
    ])('should find results for "%s"', (search, minExpected) => {
      const results = advancedFuzzySearch(typedTestData, search);
      expect(results.length).toBeGreaterThanOrEqual(minExpected);
    });
  });

  // Test partial word matching with typos
  describe("Partial word matching and typos", () => {
    it.each([
      ["batma", 1], // "batman" with missing 'n'
      ["ninj", 1], // "ninja" with missing 'a'
      ["yakuz", 1], // "yakuza" with missing 'a'
      ["bluray", 1], // "bluray" (common variation)
      ["webrip", 1], // "webrip" (common format)
      ["h265", 1], // "h.265" without dot
      ["h264", 1], // "h.264" without dot
      ["avc", 1], // "avc" (h264 alternative name)
    ])('should find results for partial/typo "%s"', (partial, minExpected) => {
      const results = advancedFuzzySearch(typedTestData, partial);
      expect(results.length).toBeGreaterThanOrEqual(minExpected);
    });
  });

  // Test real-world user search patterns
  describe("Real-world user search patterns", () => {
    it.each([
      ["bat 720 multi", 1], // "batman 720p multiple"
      ["bat web x265", 1], // "batman web-dl x265"
      ["bat bluray hevc", 1], // "batman bluray hevc"
      ["bat 1080 hevc", 1], // "batman 1080p hevc"
      ["bat 2025 1080", 1], // "batman 2025 1080p"
      ["bat begins 1080", 1], // "batman begins 1080p"
      ["bat begins bluray", 1], // "batman begins bluray"
      ["bat ninja 1080", 1], // "batman ninja 1080p"
    ])(
      'should find results for real-world search "%s"',
      (search, minExpected) => {
        const results = advancedFuzzySearch(typedTestData, search);
        expect(results.length).toBeGreaterThanOrEqual(minExpected);
      }
    );
  });

  // Test mixed case and abbreviations
  describe("Mixed case with abbreviations", () => {
    it("should handle mixed case abbreviations", () => {
      const results1 = advancedFuzzySearch(typedTestData, "BaT 720 MuLTi");
      const results2 = advancedFuzzySearch(typedTestData, "bat 720 multi");
      const results3 = advancedFuzzySearch(typedTestData, "BAT 720 MULTI");

      expect(results1.length).toBe(results2.length);
      expect(results1.length).toBe(results3.length);
    });

    it("should handle mixed case with full words", () => {
      const results1 = advancedFuzzySearch(typedTestData, "BaTmAn NiNjA");
      const results2 = advancedFuzzySearch(typedTestData, "batman ninja");
      const results3 = advancedFuzzySearch(typedTestData, "BATMAN NINJA");

      expect(results1.length).toBe(results2.length);
      expect(results1.length).toBe(results3.length);
    });
  });

  // Test abbreviation expansion
  describe("Abbreviation expansion", () => {
    it("should match 'web' with 'web-dl', 'webrip', or 'web'", () => {
      const results = advancedFuzzySearch(typedTestData, "bat web");
      expect(results.length).toBeGreaterThan(0);
      results.forEach((result) => {
        const titleLower = result.Title.toLowerCase();
        const hasWeb = titleLower.includes("web");
        expect(hasWeb).toBe(true);
      });
    });

    it("should match '720' with '720p'", () => {
      const results = advancedFuzzySearch(typedTestData, "720");
      expect(results.length).toBeGreaterThan(0);
      results.forEach((result) => {
        const titleLower = result.Title.toLowerCase();
        expect(titleLower).toContain("720");
      });
    });
  });
});

describe("filterValidSearchResults", () => {
  it("should filter out results with empty titles", () => {
    const validResult = typedTestData[2];
    if (!validResult) {
      throw new Error("Test data missing at index 2");
    }

    const invalidResults = [
      { ...typedTestData[0], Title: "" },
      { ...typedTestData[1], Title: "   " },
      validResult,
    ] as JackettSearchResult[];

    const filtered = filterValidSearchResults(invalidResults);
    expect(filtered.length).toBe(1);
    expect(filtered[0]?.Title).toBe(validResult.Title);
  });

  it("should keep all valid results", () => {
    const filtered = filterValidSearchResults(typedTestData);
    expect(filtered.length).toBe(typedTestData.length);
  });
});

describe("compareSearchResults", () => {
  const itemA: JackettSearchResult = {
    Title: "Alpha Movie 1080p",
    Link: "magnet:?xt=urn:btih:hash-a",
    InfoHash: "hash-a",
    Seeders: 150,
    Leechers: 10,
    Size: 2000000000,
    IndexerId: "TrackerA",
    Year: 2024,
    Details: "https://trackera.org/details/1",
    Relevance: 0.8,
  };

  const itemB: JackettSearchResult = {
    ...itemA,
    Title: "Beta Movie 720p",
    Link: "magnet:?xt=urn:btih:hash-b",
    InfoHash: "hash-b",
    Seeders: 50,
    Leechers: 40,
    Size: 1000000000,
    IndexerId: "TrackerB",
    Year: 2025,
    Details: "https://trackerb.org/details/2",
    Relevance: 0.95,
  };

  it("sorts by Seeders descending by default", () => {
    const res = compareSearchResults(itemA, itemB, "Seeders", "desc");
    expect(res).toBeLessThan(0); // itemA (150) should come before itemB (50) in descending order
  });

  it("sorts by Seeders ascending", () => {
    const res = compareSearchResults(itemA, itemB, "Seeders", "asc");
    expect(res).toBeGreaterThan(0); // itemB (50) should come before itemA (150) in ascending order
  });

  it("sorts by Size descending", () => {
    const res = compareSearchResults(itemA, itemB, "Size", "desc");
    expect(res).toBeLessThan(0); // itemA (2GB) comes before itemB (1GB)
  });

  it("sorts by Title ascending", () => {
    const res = compareSearchResults(itemA, itemB, "Title", "asc");
    expect(res).toBeLessThan(0); // "Alpha" comes before "Beta"
  });

  it("sorts by Year descending", () => {
    const res = compareSearchResults(itemA, itemB, "Year", "desc");
    expect(res).toBeGreaterThan(0); // itemB (2025) is newer than itemA (2024)
  });

  it("handles null and undefined values safely without crashing", () => {
    const nullItem = {
      ...itemA,
      Seeders: undefined as unknown as number,
      Size: null as unknown as number,
    };
    expect(() =>
      compareSearchResults(nullItem, itemB, "Seeders", "desc")
    ).not.toThrow();
    expect(() =>
      compareSearchResults(nullItem, itemB, "Size", "desc")
    ).not.toThrow();
  });

  it("applies secondary tie-breaker on Seeders when primary field is identical", () => {
    const sameSizeA = { ...itemA, Size: 1000, Seeders: 200 };
    const sameSizeB = { ...itemB, Size: 1000, Seeders: 50 };
    // Primary field is Size, ascending -> diff is 0, so secondary tie breaker applies (Seeders desc)
    const res = compareSearchResults(sameSizeA, sameSizeB, "Size", "asc");
    expect(res).toBeLessThan(0); // sameSizeA has more seeders, so it comes first
  });

  it("uses hoisted Intl.Collator for natural numeric and base-sensitivity sorting without calling String.prototype.localeCompare", () => {
    const localeCompareSpy = vi.spyOn(String.prototype, "localeCompare");

    const ep2 = { ...itemA, Title: "Episode 2", IndexerId: "tracker2" };
    const ep10 = { ...itemA, Title: "Episode 10", IndexerId: "tracker10" };
    expect(compareSearchResults(ep2, ep10, "Title", "asc")).toBeLessThan(0);
    expect(compareSearchResults(ep2, ep10, "IndexerId", "asc")).toBeLessThan(0);

    // Base sensitivity treats accented/case variants as equal before tie-breaking
    const plain = { ...itemA, Title: "cafe", Seeders: 10 };
    const accented = { ...itemA, Title: "CAFÉ", Seeders: 10 };
    expect(compareSearchResults(plain, accented, "Title", "asc")).toBe(0);

    // Null/undefined string fields do not throw
    const missingTitle = {
      ...itemA,
      Title: undefined as unknown as string,
      IndexerId: null as unknown as string,
    };
    expect(() =>
      compareSearchResults(missingTitle, itemB, "Title", "asc")
    ).not.toThrow();
    expect(() =>
      compareSearchResults(missingTitle, itemB, "IndexerId", "asc")
    ).not.toThrow();

    expect(localeCompareSpy).not.toHaveBeenCalled();
    localeCompareSpy.mockRestore();
  });
});

describe("getRowId", () => {
  it("produces distinct row IDs when two indexers return the same InfoHash", () => {
    const base: JackettSearchResult = {
      Title: "Ubuntu 24.04",
      Link: "magnet:?xt=urn:btih:samehash",
      InfoHash: "samehash",
      Seeders: 50,
      Leechers: 5,
      Size: 1024,
      IndexerId: "1337x",
      Year: 2024,
      Details: "https://1337x.to/1",
    };
    const fromOtherIndexer: JackettSearchResult = {
      ...base,
      IndexerId: "nyaa",
    };

    expect(getRowId(base)).not.toBe(getRowId(fromOtherIndexer));
    expect(getRowId(base)).toContain("1337x");
    expect(getRowId(fromOtherIndexer)).toContain("nyaa");
  });
});

describe("Wave 4 rich metadata, facets, and highlight helpers", () => {
  it("normalizes rich metadata fields, maps Peers to Leechers fallback, and tolerates legacy 9-field payloads", () => {
    const legacy = normalizeSearchResult({
      Title: "Legacy Item",
      Link: "magnet:?xt=urn:btih:abc",
      InfoHash: "abc",
      Seeders: 10,
      Leechers: 2,
      Size: 1024,
      IndexerId: "1337x",
      Year: 2023,
      Details: "https://example.com",
    });
    expect(legacy).not.toBeNull();
    expect(legacy!.Title).toBe("Legacy Item");
    expect(legacy!.Leechers).toBe(2);
    expect(legacy!.PublishDate).toBeUndefined();

    const rich = normalizeSearchResult({
      Title: "Rich Item",
      Link: "https://example.com/file.torrent",
      MagnetUri: "magnet:?xt=urn:btih:def",
      DownloadLink: "https://example.com/file.torrent",
      InfoHash: "def",
      Seeders: 40,
      Peers: 7,
      Size: 2048,
      IndexerId: "yts",
      year: 2024,
      Details: "https://example.com/d",
      PublishDate: "2026-01-15T12:00:00Z",
      Category: [2000, 2040],
      CategoryDesc: "Movies/HD",
      Grabs: 120,
      DownloadVolumeFactor: 0,
      UploadVolumeFactor: 2,
    });
    expect(rich).not.toBeNull();
    expect(rich!.Leechers).toBe(7);
    expect(rich!.Year).toBe(2024);
    expect(rich!.Category).toEqual([2000, 2040]);
    expect(rich!.CategoryDesc).toBe("Movies/HD");
    expect(rich!.Grabs).toBe(120);
    expect(rich!.DownloadVolumeFactor).toBe(0);
    expect(rich!.UploadVolumeFactor).toBe(2);
    expect(rich!.MagnetUri).toBe("magnet:?xt=urn:btih:def");
  });

  it("matches structured facets accurately", () => {
    const item: JackettSearchResult = {
      Title: "Dune.Part.Two.2024.2160p.UHD.BluRay.REMUX.HEVC",
      Link: "magnet:?xt=1",
      InfoHash: "1",
      Seeders: 55,
      Leechers: 8,
      Size: 15 * 1024 ** 3,
      IndexerId: "1337x",
      Year: 2024,
      Details: "https://example.com",
      DownloadVolumeFactor: 0,
    };

    expect(
      matchesStructuredFacets(item, {
        ...DEFAULT_FACET_FILTERS,
        hideDead: true,
        minSeeders: 50,
        sizePreset: "gt10",
        qualities: ["2160p"],
        codecs: ["HEVC", "REMUX"],
        year: 2024,
        freeleechOnly: true,
      })
    ).toBe(true);

    expect(
      matchesStructuredFacets(item, {
        ...DEFAULT_FACET_FILTERS,
        sizePreset: "lt2",
      })
    ).toBe(false);
  });

  it("tokenizes highlights safely with regex special characters escaped", () => {
    const tokens = tokenizeHighlight("Movie (2024) [1080p] C++", [
      "c++ [1080p]",
    ]);
    const highlighted = tokens.filter((t) => t.highlighted).map((t) => t.text);
    expect(highlighted).toEqual(["[1080p]", "C++"]);
    expect(tokens.map((t) => t.text).join("")).toBe("Movie (2024) [1080p] C++");
  });

  it("formats relative ages and sorts by PublishDate", () => {
    const now = Date.parse("2026-06-15T12:00:00Z");
    expect(formatRelativeAge("2026-06-15T09:00:00Z", now)).toBe("3h ago");
    expect(formatRelativeAge("2026-06-12T12:00:00Z", now)).toBe("3d ago");
    expect(formatRelativeAge("invalid-date", now)).toBeNull();

    const older: JackettSearchResult = {
      Title: "Older",
      Link: "magnet:?xt=1",
      InfoHash: "1",
      Seeders: 10,
      Leechers: 1,
      Size: 100,
      IndexerId: "1337x",
      Year: 2023,
      Details: "",
      PublishDate: "2025-01-01T00:00:00Z",
    };
    const newer: JackettSearchResult = {
      ...older,
      Title: "Newer",
      PublishDate: "2026-01-01T00:00:00Z",
    };

    expect(
      compareSearchResults(newer, older, "PublishDate", "desc")
    ).toBeLessThan(0);
  });
});

describe("Wave 6 negative exclusions and additive metadata normalization", () => {
  it("excludes -term tokens in both fuzzy and exclusion-only queries", () => {
    const items: JackettSearchResult[] = [
      {
        Title: "Dune.Part.Two.2024.2160p.BluRay.HEVC-GRP",
        Link: "magnet:?xt=1",
        InfoHash: "1",
        Seeders: 100,
        Leechers: 5,
        Size: 10_000_000_000,
        IndexerId: "1337x",
        Year: 2024,
        Details: "",
      },
      {
        Title: "Dune.Part.Two.2024.HDCAM.x264-CAM",
        Link: "magnet:?xt=2",
        InfoHash: "2",
        Seeders: 50,
        Leechers: 10,
        Size: 1_500_000_000,
        IndexerId: "1337x",
        Year: 2024,
        Details: "",
      },
    ];

    const filtered = advancedFuzzySearch(items, "dune -cam");
    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.Title).toContain("BluRay");

    const exclusionOnly = advancedFuzzySearch(items, "-cam");
    expect(exclusionOnly).toHaveLength(1);
    expect(exclusionOnly[0]?.Title).toContain("BluRay");
  });

  it("normalizes additive Wave 6 metadata and rejects non-http(s) Poster URLs", () => {
    const normalized = normalizeSearchResult({
      Title: "Rich Release",
      Link: "https://example.com/a.torrent",
      Seeders: 12,
      Leechers: 3,
      Size: 1000,
      IndexerId: "tracker",
      Details: "https://example.com/1",
      Imdb: "tt15239678",
      TMDb: 693134,
      TVDBId: 12345,
      Poster: "https://image.tmdb.org/t/p/w300/poster.jpg",
      Files: 4,
      MinimumRatio: 1.5,
      MinimumSeedTime: 86400,
      TrackerType: "private",
      Description: "Full UHD release",
    });

    expect(normalized).not.toBeNull();
    expect(normalized!.Imdb).toBe("tt15239678");
    expect(normalized!.TMDb).toBe(693134);
    expect(normalized!.TVDBId).toBe(12345);
    expect(normalized!.Poster).toBe(
      "https://image.tmdb.org/t/p/w300/poster.jpg"
    );
    expect(normalized!.Files).toBe(4);
    expect(normalized!.MinimumRatio).toBe(1.5);
    expect(normalized!.MinimumSeedTime).toBe(86400);
    expect(normalized!.TrackerType).toBe("private");
    expect(normalized!.Description).toBe("Full UHD release");

    const unsafePoster = normalizeSearchResult({
      Title: "Unsafe Poster",
      Link: "https://example.com/b.torrent",
      Seeders: 5,
      Leechers: 1,
      Size: 500,
      IndexerId: "tracker",
      Details: "",
      Poster: "javascript:alert(1)",
    });
    expect(unsafePoster?.Poster).toBeNull();
  });

  it("normalizes omitted optional keys identically to explicit null values", () => {
    const withExplicitNulls = normalizeSearchResult({
      Title: "Omitted vs Null Release",
      Link: "https://example.com/release.torrent",
      InfoHash: null,
      Seeders: 18,
      Leechers: null,
      Size: 4096,
      IndexerId: "1337x",
      Year: null,
      Details: "https://example.com/details/1",
      Relevance: null,
      PublishDate: null,
      Category: null,
      CategoryDesc: null,
      Grabs: null,
      DownloadVolumeFactor: null,
      UploadVolumeFactor: null,
      MagnetUri: null,
      DownloadLink: null,
      Imdb: null,
      TMDb: null,
      TVDBId: null,
      Poster: null,
      Files: null,
      MinimumRatio: null,
      MinimumSeedTime: null,
      TrackerType: null,
      Description: null,
    });

    const withOmittedKeys = normalizeSearchResult({
      Title: "Omitted vs Null Release",
      Link: "https://example.com/release.torrent",
      Seeders: 18,
      Size: 4096,
      IndexerId: "1337x",
      Details: "https://example.com/details/1",
    });

    expect(withExplicitNulls).not.toBeNull();
    expect(withOmittedKeys).not.toBeNull();
    expect(withOmittedKeys).toEqual(withExplicitNulls);
    expect(withOmittedKeys?.InfoHash).toBeNull();
    expect(withOmittedKeys?.Leechers).toBeNull();
    expect(withOmittedKeys?.Year).toBeNull();
  });

  it("matchesStructuredFacets produces identical results with hoisted releaseGroupsLower and whitespace-padded groups", () => {
    const item: JackettSearchResult = {
      Title: "Dune.Part.Two.2024.2160p.WEB-DL.DDP5.1.H.265-NTb",
      Link: "magnet:?xt=1",
      InfoHash: "1",
      Seeders: 50,
      Leechers: 4,
      Size: 12 * 1024 ** 3,
      IndexerId: "1337x",
      Year: 2024,
      Details: "https://example.com",
    };
    const facets = {
      ...DEFAULT_FACET_FILTERS,
      releaseGroups: ["  ntb ", "Framestor"],
    };
    const releaseGroupsLower = new Set(
      facets.releaseGroups.map((g) => g.trim().toLowerCase())
    );
    const now = Date.now();

    expect(
      matchesStructuredFacets(item, facets, now, { releaseGroupsLower })
    ).toBe(matchesStructuredFacets(item, facets, now));
    expect(
      matchesStructuredFacets(item, facets, now, { releaseGroupsLower })
    ).toBe(true);

    const nonMatchFacets = {
      ...DEFAULT_FACET_FILTERS,
      releaseGroups: ["  Framestor  "],
    };
    const nonMatchLower = new Set(
      nonMatchFacets.releaseGroups.map((g) => g.trim().toLowerCase())
    );
    expect(
      matchesStructuredFacets(item, nonMatchFacets, now, {
        releaseGroupsLower: nonMatchLower,
      })
    ).toBe(false);
  });
});
