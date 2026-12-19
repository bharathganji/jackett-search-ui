import { describe, expect, it } from "vitest";

import {
  DEFAULT_INDEXER_SELECTION,
  isPlainObject,
  sanitizeIndexerSelection,
} from "./indexerSelectionSanitizer";

describe("indexerSelectionSanitizer", () => {
  it("identifies plain objects", () => {
    expect(isPlainObject({})).toBe(true);
    expect(isPlainObject(null)).toBe(false);
    expect(isPlainObject([])).toBe(false);
    expect(isPlainObject("str")).toBe(false);
  });

  it("sanitizes indexer selection payloads and deduplicates ids", () => {
    expect(sanitizeIndexerSelection(null)).toEqual(DEFAULT_INDEXER_SELECTION);
    expect(
      sanitizeIndexerSelection({
        selectedIndexers: [" 1337x ", "1337x", "", 42, "nyaa"],
        searchMode: "selected",
      })
    ).toEqual({
      selectedIndexers: ["1337x", "nyaa"],
      searchMode: "selected",
    });
    expect(
      sanitizeIndexerSelection({
        selectedIndexers: ["1337x"],
        searchMode: "invalid",
      })
    ).toEqual({
      selectedIndexers: ["1337x"],
      searchMode: "all",
    });
  });
});
