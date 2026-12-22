import { describe, expect, it } from "vitest";

import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";
import type { Indexer } from "@/types/indexer";

import {
  buildRecentSearchMeta,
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
});
