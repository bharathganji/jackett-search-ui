import { render, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  StudioAndListsController,
  type StudioAndListsSnapshot,
} from "./StudioAndListsController";

describe("StudioAndListsController", () => {
  it("mounts studio, saved torrents, and hidden releases hooks and publishes a snapshot", async () => {
    const snapshots: StudioAndListsSnapshot[] = [];
    render(
      <StudioAndListsController onSnapshot={(snap) => snapshots.push(snap)} />
    );

    await waitFor(() => {
      expect(snapshots.length).toBeGreaterThan(0);
    });
    const latest = snapshots[snapshots.length - 1]!;
    expect(
      latest.studio.qualityProfilesState.allProfiles.length
    ).toBeGreaterThan(0);
    expect(latest.savedTorrentsState.savedTorrents).toEqual([]);
    expect(latest.hiddenReleasesState.hiddenReleases).toEqual([]);
    expect(typeof latest.handleHideResult).toBe("function");
    expect(typeof latest.handleHideMany).toBe("function");
  });
});
