import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Indexer } from "@/types/indexer";

import { useIndexerReconciliation } from "./useIndexerReconciliation";

const liveIndexers: Indexer[] = [
  { id: "1337x", name: "1337x", site_link: "https://1337x.to" },
  { id: "yts", name: "YTS", site_link: "https://yts.mx" },
];

describe("useIndexerReconciliation", () => {
  it("removes unavailable indexers from persisted selection and announces notice", () => {
    const setSelectedIndexerFilters = vi.fn();
    const setUrlIndexerOverride = vi.fn();
    const setPersistedIndexerSelection = vi.fn();
    const setInfo = vi.fn();
    const announcePolite = vi.fn();

    renderHook(() =>
      useIndexerReconciliation({
        indexers: liveIndexers,
        selectedIndexerFilters: ["1337x", "dead-indexer"],
        setSelectedIndexerFilters,
        urlIndexerOverride: null,
        setUrlIndexerOverride,
        persistedIndexerSelection: {
          selectedIndexers: ["1337x", "gone"],
          searchMode: "selected",
        },
        setPersistedIndexerSelection,
        setInfo,
        announcePolite,
      })
    );

    expect(setSelectedIndexerFilters).toHaveBeenCalledWith(["1337x"]);
    expect(setPersistedIndexerSelection).toHaveBeenCalledWith({
      selectedIndexers: ["1337x"],
      searchMode: "selected",
    });
    expect(setInfo).toHaveBeenCalledWith(
      "Removed unavailable indexer from selection: gone"
    );
    expect(announcePolite).toHaveBeenCalledWith(
      "Removed unavailable indexer from selection: gone"
    );
  });

  it("resets searchMode to all when all persisted indexers are removed", () => {
    const setPersistedIndexerSelection = vi.fn();

    renderHook(() =>
      useIndexerReconciliation({
        indexers: liveIndexers,
        selectedIndexerFilters: [],
        setSelectedIndexerFilters: vi.fn(),
        urlIndexerOverride: null,
        setUrlIndexerOverride: vi.fn(),
        persistedIndexerSelection: {
          selectedIndexers: ["gone"],
          searchMode: "selected",
        },
        setPersistedIndexerSelection,
        setInfo: vi.fn(),
        announcePolite: vi.fn(),
      })
    );

    expect(setPersistedIndexerSelection).toHaveBeenCalledWith({
      selectedIndexers: [],
      searchMode: "all",
    });
  });

  it("transitions a urlIndexerOverride with zero live IDs to explicit all mode without altering persistedIndexerSelection", () => {
    const setUrlIndexerOverride = vi.fn();
    const setPersistedIndexerSelection = vi.fn();

    renderHook(() =>
      useIndexerReconciliation({
        indexers: liveIndexers,
        selectedIndexerFilters: [],
        setSelectedIndexerFilters: vi.fn(),
        urlIndexerOverride: {
          selectedIndexers: ["stale1", "stale2"],
          searchMode: "selected",
        },
        setUrlIndexerOverride,
        persistedIndexerSelection: {
          selectedIndexers: ["1337x"],
          searchMode: "selected",
        },
        setPersistedIndexerSelection,
        setInfo: vi.fn(),
        announcePolite: vi.fn(),
      })
    );

    expect(setUrlIndexerOverride).toHaveBeenCalledWith({
      selectedIndexers: [],
      searchMode: "all",
    });
    expect(setPersistedIndexerSelection).not.toHaveBeenCalled();
  });

  it("leaves an existing all-mode urlIndexerOverride unchanged without altering persistedIndexerSelection", () => {
    const setUrlIndexerOverride = vi.fn();
    const setPersistedIndexerSelection = vi.fn();

    renderHook(() =>
      useIndexerReconciliation({
        indexers: liveIndexers,
        selectedIndexerFilters: [],
        setSelectedIndexerFilters: vi.fn(),
        urlIndexerOverride: {
          selectedIndexers: [],
          searchMode: "all",
        },
        setUrlIndexerOverride,
        persistedIndexerSelection: {
          selectedIndexers: ["gone"],
          searchMode: "selected",
        },
        setPersistedIndexerSelection,
        setInfo: vi.fn(),
        announcePolite: vi.fn(),
      })
    );

    expect(setUrlIndexerOverride).not.toHaveBeenCalled();
    expect(setPersistedIndexerSelection).not.toHaveBeenCalled();
  });
});
