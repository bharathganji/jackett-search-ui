import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { DownloadTorrentItem } from "@/lib/api";

import { QueueCardDisclosurePanels } from "./QueueCardDisclosurePanels";

const item: DownloadTorrentItem = {
  info_hash: "ABCDEF",
  name: "Dune 2021",
  state: "downloading",
  progress: 0.4,
  size: 1000,
  download_speed: 10,
  upload_speed: 0,
  eta: 60,
  category: "",
  save_path: "",
  tags: [],
};

describe("QueueCardDisclosurePanels", () => {
  it("renders inline remove confirmation and invokes remove/delete/cancel callbacks", async () => {
    const user = userEvent.setup();
    const onConfirmRemove = vi.fn();
    const onCancelRemove = vi.fn();

    render(
      <QueueCardDisclosurePanels
        item={item}
        index={2}
        hashKey="abcdef"
        clientName="qBittorrent"
        isPending={false}
        isConfirmingRemove={true}
        showFiles={false}
        showDiagnostics={false}
        showOrganize={false}
        confirmId="c1"
        filesPanelId="f1"
        diagnosticsPanelId="d1"
        organizePanelId="o1"
        onCloseOrganize={vi.fn()}
        onConfirmRemove={onConfirmRemove}
        onCancelRemove={onCancelRemove}
      />
    );

    await user.click(
      screen.getByRole("button", { name: "Remove torrent only" })
    );
    expect(onConfirmRemove).toHaveBeenCalledWith("ABCDEF", "abcdef", false, 2);

    await user.click(
      screen.getByRole("button", { name: "Delete torrent & files" })
    );
    expect(onConfirmRemove).toHaveBeenCalledWith("ABCDEF", "abcdef", true, 2);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancelRemove).toHaveBeenCalledWith("abcdef");
  });
});
