import { act, render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { toast } from "@/lib/toast";
import type { JackettSearchResult } from "@/types/search";

import {
  StudioAndListsController,
  type StudioAndListsSnapshot,
} from "./StudioAndListsController";

function makeResult(title: string, link: string): JackettSearchResult {
  return {
    Title: title,
    IndexerId: "IndexerA",
    Size: 1000,
    Seeders: 5,
    Leechers: 1,
    CategoryDesc: "Movies",
    PublishDate: "2025-01-01T00:00:00Z",
    Link: link,
    InfoHash: null,
    Year: 2025,
    Details: link,
  };
}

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

  it("hides single and multiple releases with undo toast actions", async () => {
    const toastSpy = vi.spyOn(toast, "info");
    const snapshots: StudioAndListsSnapshot[] = [];
    render(
      <StudioAndListsController onSnapshot={(snap) => snapshots.push(snap)} />
    );

    await waitFor(() => {
      expect(snapshots.length).toBeGreaterThan(0);
    });

    const latest = () => snapshots[snapshots.length - 1]!;
    const r1 = makeResult("Movie One", "guid-1");
    const r2 = makeResult("Movie Two", "guid-2");

    act(() => {
      latest().handleHideResult(r1);
    });
    expect(latest().hiddenReleasesState.hiddenReleases).toHaveLength(1);
    const undoSingle = toastSpy.mock.calls[toastSpy.mock.calls.length - 1]?.[2];
    expect(undoSingle?.label).toBe("Undo");
    act(() => {
      undoSingle?.onClick();
    });
    expect(latest().hiddenReleasesState.hiddenReleases).toHaveLength(0);

    // Empty batch is a no-op
    act(() => {
      latest().handleHideMany([]);
    });
    expect(latest().hiddenReleasesState.hiddenReleases).toHaveLength(0);

    // Multiple items
    act(() => {
      latest().handleHideMany([r1, r2]);
    });
    expect(latest().hiddenReleasesState.hiddenReleases).toHaveLength(2);
    const undoMany = toastSpy.mock.calls[toastSpy.mock.calls.length - 1]?.[2];
    act(() => {
      undoMany?.onClick();
    });
    expect(latest().hiddenReleasesState.hiddenReleases).toHaveLength(0);
  });
});
