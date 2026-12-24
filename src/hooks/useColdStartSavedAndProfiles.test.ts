import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { SavedAndProfilesSnapshot } from "@/components/lazy/SavedAndProfilesController";
import { createDefaultUrlSearchState } from "@/lib/urlSearchStateDefaults";

import { useColdStartSavedAndProfiles } from "./useColdStartSavedAndProfiles";

describe("useColdStartSavedAndProfiles", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("reads cold-start storage and replays queued mutations once controller publishes", () => {
    const state = createDefaultUrlSearchState();
    state.q = "dune";
    window.localStorage.setItem(
      "jackett-saved-searches",
      JSON.stringify([{ id: "s1", name: "Dune", createdAt: 1, state }])
    );

    const { result } = renderHook(() => useColdStartSavedAndProfiles(false));
    expect(result.current.savedAndProfilesMounted).toBe(false);
    expect(result.current.savedSearchesState.savedSearches).toHaveLength(1);

    act(() => {
      result.current.mountSavedAndProfiles();
      expect(
        result.current.savedSearchesState.saveSearch("Dune 2", state)
      ).toBeNull();
      expect(
        result.current.savedSearchesState.updateSavedSearch("s1", {
          name: "Renamed",
        })
      ).toBeNull();
      result.current.savedSearchesState.recordSavedSearchRun("s1", ["k1"], 100);
      result.current.savedSearchesState.recordSavedSearchCheck("s1", {
        status: "ok",
        unseenCount: 2,
        checkedAt: 200,
      });
      result.current.savedSearchesState.recordSavedSearchChecksBatch([
        {
          id: "s1",
          outcome: { status: "ok", unseenCount: 1, checkedAt: 300 },
        },
      ]);
      result.current.savedSearchesState.deleteSavedSearch("s1");
      expect(
        result.current.savedSearchesState.importSavedSearches([], "merge")
      ).toBe(0);

      expect(
        result.current.indexerProfilesState.createProfile("Fast", ["idx1"])
      ).toBeNull();
      expect(
        result.current.indexerProfilesState.renameProfile("p1", "Faster")
      ).toBe(false);
      expect(
        result.current.indexerProfilesState.updateProfile("p1", ["idx2"])
      ).toBe(false);
      result.current.indexerProfilesState.deleteProfile("p1");
      expect(
        result.current.indexerProfilesState.importProfiles([], "replace")
      ).toBe(0);
    });
    expect(result.current.savedAndProfilesMounted).toBe(true);

    const liveSnapshot: SavedAndProfilesSnapshot = {
      savedSearchesState: {
        savedSearches: [],
        saveSearch: vi.fn(),
        updateSavedSearch: vi.fn(),
        recordSavedSearchRun: vi.fn(),
        recordSavedSearchCheck: vi.fn(),
        recordSavedSearchChecksBatch: vi.fn(),
        deleteSavedSearch: vi.fn(),
        importSavedSearches: vi.fn(),
      },
      indexerProfilesState: {
        profiles: [],
        createProfile: vi.fn(),
        renameProfile: vi.fn(),
        updateProfile: vi.fn(),
        deleteProfile: vi.fn(),
        importProfiles: vi.fn(),
      },
    };

    act(() => {
      result.current.publishSavedAndProfiles(liveSnapshot);
    });

    expect(liveSnapshot.savedSearchesState.saveSearch).toHaveBeenCalledWith(
      "Dune 2",
      state,
      undefined
    );
    expect(
      liveSnapshot.savedSearchesState.updateSavedSearch
    ).toHaveBeenCalledWith("s1", { name: "Renamed" });
    expect(
      liveSnapshot.savedSearchesState.recordSavedSearchRun
    ).toHaveBeenCalledWith("s1", ["k1"], 100);
    expect(
      liveSnapshot.savedSearchesState.recordSavedSearchCheck
    ).toHaveBeenCalledWith("s1", {
      status: "ok",
      unseenCount: 2,
      checkedAt: 200,
    });
    expect(
      liveSnapshot.savedSearchesState.recordSavedSearchChecksBatch
    ).toHaveBeenCalledTimes(1);
    expect(
      liveSnapshot.savedSearchesState.deleteSavedSearch
    ).toHaveBeenCalledWith("s1");
    expect(
      liveSnapshot.savedSearchesState.importSavedSearches
    ).toHaveBeenCalledWith([], "merge");
    expect(
      liveSnapshot.indexerProfilesState.createProfile
    ).toHaveBeenCalledWith("Fast", ["idx1"]);
    expect(
      liveSnapshot.indexerProfilesState.renameProfile
    ).toHaveBeenCalledWith("p1", "Faster");
    expect(
      liveSnapshot.indexerProfilesState.updateProfile
    ).toHaveBeenCalledWith("p1", ["idx2"]);
    expect(
      liveSnapshot.indexerProfilesState.deleteProfile
    ).toHaveBeenCalledWith("p1");
    expect(
      liveSnapshot.indexerProfilesState.importProfiles
    ).toHaveBeenCalledWith([], "replace");
    expect(result.current.savedSearchesState).toBe(
      liveSnapshot.savedSearchesState
    );
  });
});
