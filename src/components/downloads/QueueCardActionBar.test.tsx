import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { DownloadTorrentItem } from "@/lib/api";

import { QueueCardActionBar } from "./QueueCardActionBar";

const item: DownloadTorrentItem = {
  info_hash: "ABCDEF",
  name: "Dune 2021",
  state: "paused",
  progress: 0.5,
  size: 1000,
  download_speed: 0,
  upload_speed: 0,
  eta: 0,
  category: "",
  save_path: "",
  tags: [],
};

describe("QueueCardActionBar", () => {
  it("invokes resume, recheck, reannounce, disclosure toggles, and remove confirm", async () => {
    const user = userEvent.setup();
    const onTogglePauseResume = vi.fn();
    const onRecheck = vi.fn();
    const onReannounce = vi.fn();
    const onToggleFiles = vi.fn();
    const onToggleDiagnostics = vi.fn();
    const onToggleOrganize = vi.fn();
    const onToggleConfirmRemove = vi.fn();

    render(
      <QueueCardActionBar
        item={item}
        hashKey="abcdef"
        isPaused={true}
        isPending={false}
        isConfirmingRemove={false}
        showFiles={false}
        showDiagnostics={false}
        showOrganize={false}
        hasOrganize={true}
        confirmId="c1"
        filesPanelId="f1"
        diagnosticsPanelId="d1"
        organizePanelId="o1"
        organizeBtnRef={{ current: null }}
        onTogglePauseResume={onTogglePauseResume}
        onRecheck={onRecheck}
        onReannounce={onReannounce}
        onToggleFiles={onToggleFiles}
        onToggleDiagnostics={onToggleDiagnostics}
        onToggleOrganize={onToggleOrganize}
        onToggleConfirmRemove={onToggleConfirmRemove}
        onRegisterRemoveButton={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: "Resume Dune 2021" }));
    await user.click(screen.getByRole("button", { name: "Recheck Dune 2021" }));
    await user.click(
      screen.getByRole("button", { name: "Reannounce Dune 2021" })
    );
    await user.click(
      screen.getByRole("button", { name: "Manage files for Dune 2021" })
    );
    await user.click(
      screen.getByRole("button", { name: "Trackers and swarm for Dune 2021" })
    );
    await user.click(
      screen.getByRole("button", { name: "Organize Dune 2021" })
    );
    await user.click(screen.getByRole("button", { name: "Remove Dune 2021" }));

    expect(onTogglePauseResume).toHaveBeenCalledWith("ABCDEF", true);
    expect(onRecheck).toHaveBeenCalledWith("ABCDEF");
    expect(onReannounce).toHaveBeenCalledWith("ABCDEF");
    expect(onToggleFiles).toHaveBeenCalledTimes(1);
    expect(onToggleDiagnostics).toHaveBeenCalledTimes(1);
    expect(onToggleOrganize).toHaveBeenCalledTimes(1);
    expect(onToggleConfirmRemove).toHaveBeenCalledWith("abcdef", false);
  });
});
