import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { useStudioState } from "./useStudioState";

describe("useStudioState", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("opens, switches tab, closes cleanly, and blocks release groups", () => {
    const { result } = renderHook(() => useStudioState());
    expect(result.current.studioModalOpen).toBe(false);
    expect(result.current.studioInitialTab).toBe("profiles");

    act(() => {
      result.current.openStudio("rules");
    });
    expect(result.current.studioModalOpen).toBe(true);
    expect(result.current.studioInitialTab).toBe("rules");

    act(() => {
      result.current.handleBlockReleaseGroup("YTS");
    });
    expect(result.current.releaseRulesState.blockedGroups).toEqual(["YTS"]);

    act(() => {
      result.current.closeStudio();
    });
    expect(result.current.studioModalOpen).toBe(false);
  });
});
