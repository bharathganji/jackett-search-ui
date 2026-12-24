import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { buildBackupPayload, serializeBackupJson } from "@/lib/backupUtils";

import { BackupModal } from "./BackupModal";

describe("BackupModal", () => {
  it("hides the sr-only file input from tab order and announces parsed backup summary in a polite status region", async () => {
    const onImport = vi.fn();
    const onClose = vi.fn();
    const user = userEvent.setup();

    render(
      <BackupModal
        open={true}
        onClose={onClose}
        indexerProfiles={[
          {
            id: "p1",
            name: "Movies",
            indexerIds: ["yts"],
            createdAt: 1,
            updatedAt: 1,
          },
        ]}
        savedSearches={[]}
        savedTorrents={[]}
        qualityPreset="balanced_1080p"
        onImport={onImport}
      />
    );

    // Persistent polite status region is mounted before file upload
    const statusRegion = screen.getByRole("status");
    expect(statusRegion).toHaveAttribute("aria-live", "polite");

    const fileInput = document.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement | null;
    expect(fileInput).not.toBeNull();
    expect(fileInput).toHaveAttribute("tabindex", "-1");
    expect(fileInput).toHaveAttribute("aria-hidden", "true");

    const payload = buildBackupPayload({
      indexerProfiles: [
        {
          id: "p2",
          name: "4K",
          indexerIds: ["1337x"],
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      savedSearches: [],
      savedTorrents: [],
      qualityPreset: "4k_hdr",
    });
    const file = new File([serializeBackupJson(payload)], "backup.json", {
      type: "application/json",
    });

    fireEvent.change(fileInput!, { target: { files: [file] } });

    await waitFor(() => {
      expect(statusRegion).toHaveTextContent(
        /Ready to merge: 1 profiles, 0 searches, 0 torrents/i
      );
    });
    expect(statusRegion.querySelectorAll("button")).toHaveLength(0);
    expect(statusRegion).not.toHaveTextContent(/Cancel|Apply Import/i);

    await user.click(screen.getByLabelText(/Replace existing/i));
    expect(statusRegion).toHaveTextContent(/Ready to replace:/i);
    expect(statusRegion).not.toHaveTextContent(/Cancel|Apply Import/i);

    await user.click(screen.getByRole("button", { name: /Apply Import/i }));
    expect(onImport).toHaveBeenCalledTimes(1);
    expect(onImport.mock.calls[0]?.[1]).toBe("replace");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("restores focus to Choose File when Cancel clears the parsed backup preview", async () => {
    const user = userEvent.setup();
    render(
      <BackupModal
        open={true}
        onClose={vi.fn()}
        indexerProfiles={[]}
        savedSearches={[]}
        savedTorrents={[]}
        qualityPreset="balanced_1080p"
        onImport={vi.fn()}
      />
    );

    const fileInput = document.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    const payload = buildBackupPayload({
      indexerProfiles: [],
      savedSearches: [],
      savedTorrents: [],
      qualityPreset: "balanced_1080p",
    });
    const file = new File([serializeBackupJson(payload)], "backup.json", {
      type: "application/json",
    });

    fireEvent.change(fileInput, { target: { files: [file] } });

    const cancelButton = await screen.findByRole("button", { name: "Cancel" });
    cancelButton.focus();
    expect(document.activeElement).toBe(cancelButton);

    await user.keyboard("{Enter}");

    const chooseFileButton = screen.getByRole("button", {
      name: /Choose File/i,
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(chooseFileButton);
    });
  });

  it("displays an alert when an invalid JSON file is uploaded", async () => {
    render(
      <BackupModal
        open={true}
        onClose={vi.fn()}
        indexerProfiles={[]}
        savedSearches={[]}
        savedTorrents={[]}
        qualityPreset="balanced_1080p"
        onImport={vi.fn()}
      />
    );

    const fileInput = document.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    const badFile = new File(["{not json"], "bad.json", {
      type: "application/json",
    });

    fireEvent.change(fileInput, { target: { files: [badFile] } });

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
  });
});
