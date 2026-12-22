import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  DownloadsProvider,
  useDownloadsActions,
} from "@/contexts/DownloadsContext";
import { StudioProvider, useStudioActions } from "@/contexts/StudioContext";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";

import { JackettDrawers } from "./JackettDrawers";

vi.mock("./SavedTorrentsDrawer", () => ({
  SavedTorrentsDrawer: ({ open }: { open: boolean }) =>
    open ? <div data-testid="saved-drawer">SavedDrawer</div> : null,
}));

vi.mock("./DownloadsQueueDrawer", () => ({
  DownloadsQueueDrawer: ({ open }: { open: boolean }) =>
    open ? <div data-testid="downloads-drawer">DownloadsDrawer</div> : null,
}));

vi.mock("./BackupModal", () => ({
  BackupModal: ({ open }: { open: boolean }) =>
    open ? <div data-testid="backup-modal">BackupModal</div> : null,
}));

vi.mock("./studio/QualityRulesStudioModal", () => ({
  QualityRulesStudioModal: ({ open }: { open: boolean }) =>
    open ? <div data-testid="studio-modal">StudioModal</div> : null,
}));

describe("JackettDrawers", () => {
  it("mounts drawers and modals strictly from domain context state", async () => {
    let studioActions: ReturnType<typeof useStudioActions> = null;
    let downloadsActions: ReturnType<typeof useDownloadsActions> = null;

    function ControlHook() {
      studioActions = useStudioActions();
      downloadsActions = useDownloadsActions();
      return null;
    }

    render(
      <DownloadsProvider initialMounted={true}>
        <StudioProvider>
          <ControlHook />
          <JackettDrawers
            onCopy={vi.fn()}
            onBulkCopyMagnets={vi.fn()}
            onExportMagnetsTxt={vi.fn()}
            indexerProfiles={[]}
            savedSearches={[]}
            qualityPreset={DEFAULT_QUALITY_PRESET}
            onSelectQualityPreset={vi.fn()}
            studioResults={[]}
            onImportBackup={vi.fn()}
            onNotifyInfo={vi.fn()}
          />
        </StudioProvider>
      </DownloadsProvider>
    );

    expect(screen.queryByTestId("saved-drawer")).not.toBeInTheDocument();
    expect(screen.queryByTestId("downloads-drawer")).not.toBeInTheDocument();
    expect(screen.queryByTestId("backup-modal")).not.toBeInTheDocument();

    act(() => {
      studioActions?.openSavedDrawer();
      downloadsActions?.openDownloadsDrawer();
      studioActions?.openBackupModal();
    });

    await waitFor(() => {
      expect(screen.getByTestId("saved-drawer")).toBeInTheDocument();
      expect(screen.getByTestId("downloads-drawer")).toBeInTheDocument();
      expect(screen.getByTestId("backup-modal")).toBeInTheDocument();
    });
  });
});
