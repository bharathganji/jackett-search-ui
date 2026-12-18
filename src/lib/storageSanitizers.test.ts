import { describe, expect, it } from "vitest";

import {
  DEFAULT_DOWNLOAD_CLIENT_PREFS,
  DEFAULT_INDEXER_SELECTION,
  isPlainObject,
  sanitizeDownloadClientPrefs,
  sanitizeIndexerSelection,
} from "./storageSanitizers";

describe("storageSanitizers", () => {
  it("detects plain objects and rejects arrays/primitives/null", () => {
    expect(isPlainObject({})).toBe(true);
    expect(isPlainObject({ a: 1 })).toBe(true);
    expect(isPlainObject(null)).toBe(false);
    expect(isPlainObject([])).toBe(false);
    expect(isPlainObject("str")).toBe(false);
    expect(isPlainObject(42)).toBe(false);
  });

  it("sanitizes corrupted indexer selection payloads to safe defaults", () => {
    expect(sanitizeIndexerSelection(null)).toEqual(DEFAULT_INDEXER_SELECTION);
    expect(sanitizeIndexerSelection("corrupted")).toEqual(
      DEFAULT_INDEXER_SELECTION
    );
    expect(sanitizeIndexerSelection(["1337x"])).toEqual(
      DEFAULT_INDEXER_SELECTION
    );
    expect(
      sanitizeIndexerSelection({
        selectedIndexers: ["1337x", 42, "  1337x ", "", "nyaa"],
        searchMode: "invalid",
      })
    ).toEqual({
      selectedIndexers: ["1337x", "nyaa"],
      searchMode: "all",
    });
    expect(
      sanitizeIndexerSelection({
        selectedIndexers: ["1337x"],
        searchMode: "selected",
      })
    ).toEqual({
      selectedIndexers: ["1337x"],
      searchMode: "selected",
    });
  });

  it("sanitizes corrupted download client prefs payloads to safe defaults", () => {
    expect(sanitizeDownloadClientPrefs(null)).toEqual(
      DEFAULT_DOWNLOAD_CLIENT_PREFS
    );
    expect(sanitizeDownloadClientPrefs(123)).toEqual(
      DEFAULT_DOWNLOAD_CLIENT_PREFS
    );
    expect(
      sanitizeDownloadClientPrefs({
        clientId: 99,
        category: ["movies"],
        paused: "yes",
        tags: ["4k", 123, " 4k ", ""],
        savePath: false,
      })
    ).toEqual({
      clientId: "",
      category: "",
      paused: null,
      tags: ["4k"],
      savePath: "",
    });
    expect(
      sanitizeDownloadClientPrefs({
        clientId: "qbit",
        category: "movies",
        paused: true,
        tags: ["hdr", "remux"],
        savePath: "/downloads",
      })
    ).toEqual({
      clientId: "qbit",
      category: "movies",
      paused: true,
      tags: ["hdr", "remux"],
      savePath: "/downloads",
    });
  });
});
