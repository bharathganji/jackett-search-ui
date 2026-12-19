import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { StudioAndListsSnapshot } from "@/components/lazy/StudioAndListsController";

import {
  StudioProvider,
  useStudioActions,
  useStudioSnapshot,
  useStudioUi,
} from "./StudioContext";

describe("StudioContext", () => {
  it("opens and closes saved drawer and backup modal and flushes pending studio tab once snapshot arrives", () => {
    const openStudioSpy = vi.fn();
    let actionsRef: ReturnType<typeof useStudioActions> = null;

    function Consumer() {
      const ui = useStudioUi();
      const snapshot = useStudioSnapshot();
      actionsRef = useStudioActions();
      return (
        <div>
          <span data-testid="saved">{String(ui?.savedDrawerOpen)}</span>
          <span data-testid="backup">{String(ui?.backupModalOpen)}</span>
          <span data-testid="pending">{ui?.pendingStudioTab ?? "none"}</span>
          <span data-testid="has-snap">{String(Boolean(snapshot))}</span>
        </div>
      );
    }

    render(
      <StudioProvider>
        <Consumer />
      </StudioProvider>
    );

    act(() => {
      actionsRef?.openSavedDrawer();
      actionsRef?.openBackupModal();
      actionsRef?.requestOpenStudio("rules");
    });

    expect(screen.getByTestId("saved")).toHaveTextContent("true");
    expect(screen.getByTestId("backup")).toHaveTextContent("true");
    expect(screen.getByTestId("pending")).toHaveTextContent("rules");

    act(() => {
      actionsRef?.publishStudioSnapshot({
        studio: {
          studioModalOpen: true,
          studioInitialTab: "rules",
          openStudio: openStudioSpy,
          closeStudio: vi.fn(),
          qualityProfilesState: {
            allProfiles: [],
            customProfiles: [],
            duplicateProfile: vi.fn(),
            updateProfile: vi.fn(),
            deleteProfile: vi.fn(),
            importCustomProfiles: vi.fn(),
          },
          releaseRulesState: {
            rules: { blockedGroups: [], blockedKeywords: [] },
            bypassRules: false,
            toggleBypassRules: vi.fn(),
            addBlockedGroup: vi.fn(),
            removeBlockedGroup: vi.fn(),
            addBlockedKeyword: vi.fn(),
            removeBlockedKeyword: vi.fn(),
            importReleaseRules: vi.fn(),
          },
          handleBlockReleaseGroup: vi.fn(),
        },
        savedTorrentsState: {
          savedTorrents: [],
          savedKeys: new Set(),
          toggleSave: vi.fn(),
          saveMany: vi.fn(),
          removeSaved: vi.fn(),
          clearSaved: vi.fn(),
          updateSavedMeta: vi.fn(),
          importSavedTorrents: vi.fn(),
        },
        hiddenReleasesState: {
          hiddenReleases: [],
          hiddenKeys: new Set(),
          hideRelease: vi.fn(),
          hideMany: vi.fn(),
          unhideKeys: vi.fn(),
          clearHidden: vi.fn(),
          importHiddenReleases: vi.fn(),
        },
        handleHideResult: vi.fn(),
        handleHideMany: vi.fn(),
      } as unknown as StudioAndListsSnapshot);
    });

    expect(openStudioSpy).toHaveBeenCalledWith("rules");
    expect(screen.getByTestId("pending")).toHaveTextContent("none");
    expect(screen.getByTestId("has-snap")).toHaveTextContent("true");

    act(() => {
      actionsRef?.closeSavedDrawer();
      actionsRef?.closeBackupModal();
    });
    expect(screen.getByTestId("saved")).toHaveTextContent("false");
    expect(screen.getByTestId("backup")).toHaveTextContent("false");
  });
});
