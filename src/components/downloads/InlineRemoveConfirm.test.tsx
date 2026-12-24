import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { InlineRemoveConfirm } from "./InlineRemoveConfirm";

describe("InlineRemoveConfirm", () => {
  it("renders prompt and invokes remove, delete, and cancel callbacks", async () => {
    const user = userEvent.setup();
    const onRemoveOnly = vi.fn();
    const onDeleteFiles = vi.fn();
    const onCancel = vi.fn();

    render(
      <InlineRemoveConfirm
        id="confirm-panel"
        prompt="Remove this torrent from qBittorrent?"
        removeOnlyLabel="Remove torrent only"
        deleteFilesLabel="Delete torrent & files"
        onRemoveOnly={onRemoveOnly}
        onDeleteFiles={onDeleteFiles}
        onCancel={onCancel}
      />
    );

    expect(
      screen.getByText("Remove this torrent from qBittorrent?")
    ).toBeInTheDocument();
    expect(document.getElementById("confirm-panel")).not.toBeNull();

    await user.click(
      screen.getByRole("button", { name: "Remove torrent only" })
    );
    expect(onRemoveOnly).toHaveBeenCalledTimes(1);

    await user.click(
      screen.getByRole("button", { name: "Delete torrent & files" })
    );
    expect(onDeleteFiles).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("disables destructive buttons when disabled is true", () => {
    render(
      <InlineRemoveConfirm
        id="confirm-panel-disabled"
        prompt="Remove 2 selected torrents?"
        removeOnlyLabel="Remove torrents only"
        deleteFilesLabel="Delete torrents & files"
        disabled
        onRemoveOnly={vi.fn()}
        onDeleteFiles={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    const removeBtn = screen.getByRole("button", {
      name: "Remove torrents only",
    });
    const deleteBtn = screen.getByRole("button", {
      name: "Delete torrents & files",
    });
    expect(removeBtn).not.toBeDisabled();
    expect(removeBtn).toHaveAttribute("aria-disabled", "true");
    expect(removeBtn).toHaveAttribute("aria-busy", "true");
    expect(deleteBtn).not.toBeDisabled();
    expect(deleteBtn).toHaveAttribute("aria-disabled", "true");
    expect(deleteBtn).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
  });
});
