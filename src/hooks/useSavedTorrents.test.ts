import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { useSavedTorrents } from "./useSavedTorrents";

function makeResult(idx: number): JackettSearchResult {
  return {
    Title: `Torrent ${idx}`,
    Link: `magnet:?xt=urn:btih:hash-${idx}`,
    InfoHash: `hash-${idx}`,
    Seeders: idx,
    Leechers: 1,
    Size: 1024 * idx,
    IndexerId: "1337x",
    Year: 2024,
    Details: `https://example.com/${idx}`,
  };
}

describe("useSavedTorrents", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("toggles, deduplicates, persists, and clears saved torrents", () => {
    const item = makeResult(1);
    const { result, unmount } = renderHook(() => useSavedTorrents());

    expect(result.current.savedTorrents).toHaveLength(0);
    expect(result.current.isSaved(item)).toBe(false);

    act(() => {
      result.current.toggleSave(item);
    });
    expect(result.current.savedTorrents).toHaveLength(1);
    expect(result.current.isSaved(item)).toBe(true);

    // Duplicate saveMany does not duplicate
    act(() => {
      result.current.saveMany([item, makeResult(2)]);
    });
    expect(result.current.savedTorrents).toHaveLength(2);

    // Persisted in localStorage across mounts
    unmount();
    const { result: rehydrated } = renderHook(() => useSavedTorrents());
    expect(rehydrated.current.savedTorrents).toHaveLength(2);

    act(() => {
      rehydrated.current.toggleSave(item);
    });
    expect(rehydrated.current.savedTorrents).toHaveLength(1);

    act(() => {
      rehydrated.current.clearSaved();
    });
    expect(rehydrated.current.savedTorrents).toHaveLength(0);
  });

  it("enforces the 200-item storage cap", () => {
    const { result } = renderHook(() => useSavedTorrents());
    const batch = Array.from({ length: 215 }, (_, idx) => makeResult(idx + 1));

    act(() => {
      result.current.saveMany(batch);
    });

    expect(result.current.savedTorrents).toHaveLength(200);
  });

  it("returns exact numeric import counts in merge and replace modes", () => {
    const { result } = renderHook(() => useSavedTorrents());
    const first = makeResult(1);
    act(() => {
      result.current.toggleSave(first);
    });

    const existingKey = result.current.savedTorrents[0]!.savedKey;
    let mergeCount = -1;
    act(() => {
      mergeCount = result.current.importSavedTorrents(
        [
          { ...first, savedKey: existingKey, savedAt: "2025-01-01T00:00:00Z" },
          {
            ...makeResult(2),
            savedKey: "hash-2",
            savedAt: "2025-01-02T00:00:00Z",
          },
          {
            ...makeResult(3),
            savedKey: "hash-3",
            savedAt: "2025-01-03T00:00:00Z",
          },
        ],
        "merge"
      );
    });
    expect(mergeCount).toBe(2);
    expect(result.current.savedTorrents).toHaveLength(3);

    let replaceCount = -1;
    act(() => {
      replaceCount = result.current.importSavedTorrents(
        [
          {
            ...makeResult(9),
            savedKey: "hash-9",
            savedAt: "2025-01-09T00:00:00Z",
          },
        ],
        "replace"
      );
    });
    expect(replaceCount).toBe(1);
    expect(result.current.savedTorrents).toHaveLength(1);
  });
});
