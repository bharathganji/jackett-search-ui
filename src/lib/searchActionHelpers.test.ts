import { describe, expect, it } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";
import type { Indexer } from "@/types/indexer";

import {
  buildRecentSearchMeta,
  buildUrlStateFromSnapshot,
  resolveValidIndexerSelection,
  shouldFocusSearchOnKeyDown,
  shouldToggleIncognitoOnKeyDown,
} from "./searchActionHelpers";

function makeIndexer(id: string): Indexer {
  return {
    id,
    name: id,
    description: "",
    type: "public",
    site_link: "https://example.com",
    categories: [],
  };
}

describe("searchActionHelpers", () => {
  describe("shouldFocusSearchOnKeyDown", () => {
    it("returns true for Ctrl+K or Cmd+K on non-editable targets", () => {
      const div = document.createElement("div");
      const ctrlK = new KeyboardEvent("keydown", { key: "k", ctrlKey: true });
      Object.defineProperty(ctrlK, "target", { value: div });
      expect(shouldFocusSearchOnKeyDown(ctrlK)).toBe(true);

      const metaK = new KeyboardEvent("keydown", { key: "K", metaKey: true });
      Object.defineProperty(metaK, "target", { value: div });
      expect(shouldFocusSearchOnKeyDown(metaK)).toBe(true);
    });

    it("returns false for input/textarea/select/contentEditable targets or modifier combos", () => {
      const input = document.createElement("input");
      const evt = new KeyboardEvent("keydown", { key: "k", ctrlKey: true });
      Object.defineProperty(evt, "target", { value: input });
      expect(shouldFocusSearchOnKeyDown(evt)).toBe(false);

      const div = document.createElement("div");
      const shiftCtrlK = new KeyboardEvent("keydown", {
        key: "k",
        ctrlKey: true,
        shiftKey: true,
      });
      Object.defineProperty(shiftCtrlK, "target", { value: div });
      expect(shouldFocusSearchOnKeyDown(shiftCtrlK)).toBe(false);
    });
  });

  describe("shouldToggleIncognitoOnKeyDown", () => {
    it("returns true for Alt+Shift+I (by key or code) on non-editable targets", () => {
      const div = document.createElement("div");
      const evt = new KeyboardEvent("keydown", {
        key: "I",
        altKey: true,
        shiftKey: true,
      });
      Object.defineProperty(evt, "target", { value: div });
      expect(shouldToggleIncognitoOnKeyDown(evt)).toBe(true);

      // macOS Option+Shift+I produces a dead key / symbol with code KeyI
      const macEvt = new KeyboardEvent("keydown", {
        key: "ˆ",
        code: "KeyI",
        altKey: true,
        shiftKey: true,
      });
      Object.defineProperty(macEvt, "target", { value: div });
      expect(shouldToggleIncognitoOnKeyDown(macEvt)).toBe(true);
    });

    it("returns false for editable targets or mismatched modifiers", () => {
      const input = document.createElement("input");
      const inputEvt = new KeyboardEvent("keydown", {
        key: "I",
        altKey: true,
        shiftKey: true,
      });
      Object.defineProperty(inputEvt, "target", { value: input });
      expect(shouldToggleIncognitoOnKeyDown(inputEvt)).toBe(false);

      const div = document.createElement("div");
      const ctrlAltShiftI = new KeyboardEvent("keydown", {
        key: "I",
        altKey: true,
        shiftKey: true,
        ctrlKey: true,
      });
      Object.defineProperty(ctrlAltShiftI, "target", { value: div });
      expect(shouldToggleIncognitoOnKeyDown(ctrlAltShiftI)).toBe(false);
    });
  });

  describe("buildRecentSearchMeta", () => {
    it("omits empty arrays and inactive structured params", () => {
      expect(
        buildRecentSearchMeta([], [], DEFAULT_STRUCTURED_SEARCH_PARAMS)
      ).toEqual({});
    });

    it("includes non-empty categories, indexers, and active structured params", () => {
      const structured = {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        imdbId: "tt1234567",
      };
      expect(buildRecentSearchMeta([2000], ["nyaa"], structured)).toEqual({
        categories: [2000],
        indexers: ["nyaa"],
        structured,
      });
    });
  });

  describe("resolveValidIndexerSelection", () => {
    it("filters requested indexers and fi against live indexers", () => {
      const indexers = [makeIndexer("nyaa"), makeIndexer("yts")];
      const result = resolveValidIndexerSelection(
        indexers,
        ["nyaa", "removed"],
        ["yts", "removed"]
      );

      expect(result.validTargetIndexers).toEqual(["nyaa"]);
      expect(result.validFi).toEqual(["yts"]);
      expect(result.nextSelection).toEqual({
        selectedIndexers: ["nyaa"],
        searchMode: "selected",
      });
    });

    it("falls back to searchMode 'all' when no requested indexers remain valid", () => {
      const result = resolveValidIndexerSelection(
        [makeIndexer("nyaa")],
        ["stale"],
        []
      );
      expect(result.nextSelection).toEqual({
        selectedIndexers: [],
        searchMode: "all",
      });
    });

    it("keeps requested indexers when live indexer list is not yet loaded", () => {
      const result = resolveValidIndexerSelection([], ["nyaa"], ["nyaa"]);
      expect(result.validTargetIndexers).toEqual(["nyaa"]);
      expect(result.validFi).toEqual(["nyaa"]);
    });
  });

  describe("buildUrlStateFromSnapshot", () => {
    const baseSnapshot = {
      activeSearchQuery: "dune",
      searchMode: "search" as const,
      indexerSelection: {
        searchMode: "selected" as const,
        selectedIndexers: ["1337x"],
      },
      selectedCategories: [2000],
      selectedIndexerFilters: ["1337x"],
      filterInput: "1080p",
      sortField: "Seeders" as const,
      sortDirection: "desc" as const,
      qualityPreset: DEFAULT_QUALITY_PRESET,
      structuredParams: DEFAULT_STRUCTURED_SEARCH_PARAMS,
      facetFilters: DEFAULT_FACET_FILTERS,
    };

    it("produces canonical UrlSearchState with mode undefined for search mode", () => {
      const urlState = buildUrlStateFromSnapshot(baseSnapshot);
      expect(urlState).toEqual({
        q: "dune",
        mode: undefined,
        indexers: ["1337x"],
        categories: [2000],
        fi: ["1337x"],
        f: "1080p",
        sort: "Seeders",
        dir: "desc",
        qualityPreset: DEFAULT_QUALITY_PRESET,
        structured: DEFAULT_STRUCTURED_SEARCH_PARAMS,
        facets: DEFAULT_FACET_FILTERS,
      });
    });

    it("produces canonical UrlSearchState with mode 'browse' for browse mode", () => {
      const urlState = buildUrlStateFromSnapshot({
        ...baseSnapshot,
        searchMode: "browse",
        indexerSelection: { searchMode: "all", selectedIndexers: ["1337x"] },
      });
      expect(urlState.mode).toBe("browse");
      expect(urlState.indexers).toEqual([]);
    });

    it("applies overrides and canonicalizes mode override to browse or undefined", () => {
      const overriddenSearch = buildUrlStateFromSnapshot(
        { ...baseSnapshot, searchMode: "browse" },
        { mode: "search", sort: "Size", dir: "asc", fi: [] }
      );
      expect(overriddenSearch.mode).toBeUndefined();
      expect(overriddenSearch.sort).toBe("Size");
      expect(overriddenSearch.dir).toBe("asc");
      expect(overriddenSearch.fi).toEqual([]);

      const overriddenBrowse = buildUrlStateFromSnapshot(baseSnapshot, {
        mode: "browse",
        q: "",
      });
      expect(overriddenBrowse.mode).toBe("browse");
      expect(overriddenBrowse.q).toBe("");
    });
  });
});
