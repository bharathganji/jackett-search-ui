import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SavedAndProfilesController } from "./SavedAndProfilesController";

describe("SavedAndProfilesController", () => {
  it("publishes savedSearchesState and indexerProfilesState on mount", () => {
    const onPublish = vi.fn();
    render(
      <SavedAndProfilesController isIncognito={false} onPublish={onPublish} />
    );

    expect(onPublish).toHaveBeenCalledTimes(1);
    const snapshot = onPublish.mock.calls[0]?.[0];
    expect(snapshot.savedSearchesState.savedSearches).toEqual([]);
    expect(snapshot.indexerProfilesState.profiles).toEqual([]);
    expect(typeof snapshot.savedSearchesState.saveSearch).toBe("function");
    expect(typeof snapshot.indexerProfilesState.createProfile).toBe("function");
  });
});
