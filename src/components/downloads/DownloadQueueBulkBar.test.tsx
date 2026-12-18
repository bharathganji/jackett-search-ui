import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DownloadQueueBulkBar } from "./DownloadQueueBulkBar";

describe("DownloadQueueBulkBar", () => {
  it("renders nothing when selectedCount is 0", () => {
    const { container } = render(
      <DownloadQueueBulkBar
        selectedCount={0}
        clientName="qBittorrent"
        disabled={false}
        confirmingRemove={false}
        onToggleConfirmRemove={vi.fn()}
        onCancelConfirmRemove={vi.fn()}
        onBulkAction={vi.fn().mockResolvedValue(true)}
        onClearSelection={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("dispatches bulk pause, resume, recheck, and clear selection actions", async () => {
    const user = userEvent.setup();
    const onBulkAction = vi.fn().mockResolvedValue(true);
    const onClearSelection = vi.fn();

    render(
      <DownloadQueueBulkBar
        selectedCount={3}
        clientName="qBittorrent"
        disabled={false}
        confirmingRemove={false}
        onToggleConfirmRemove={vi.fn()}
        onCancelConfirmRemove={vi.fn()}
        onBulkAction={onBulkAction}
        onClearSelection={onClearSelection}
      />
    );

    expect(screen.getByText("3 selected")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Pause$/i }));
    expect(onBulkAction).toHaveBeenCalledWith("pause");

    await user.click(screen.getByRole("button", { name: /^Resume$/i }));
    expect(onBulkAction).toHaveBeenCalledWith("resume");

    await user.click(screen.getByRole("button", { name: /^Recheck$/i }));
    expect(onBulkAction).toHaveBeenCalledWith("recheck");

    await user.click(screen.getByRole("button", { name: /Clear selection/i }));
    expect(onClearSelection).toHaveBeenCalledTimes(1);
  });

  it("wires aria-expanded/aria-controls on Remove and returns focus on Cancel", async () => {
    const user = userEvent.setup();
    const onToggleConfirmRemove = vi.fn();
    const onCancelConfirmRemove = vi.fn();
    const onBulkAction = vi.fn().mockResolvedValue(true);

    const { rerender } = render(
      <DownloadQueueBulkBar
        selectedCount={2}
        clientName="Transmission"
        disabled={false}
        confirmingRemove={false}
        onToggleConfirmRemove={onToggleConfirmRemove}
        onCancelConfirmRemove={onCancelConfirmRemove}
        onBulkAction={onBulkAction}
        onClearSelection={vi.fn()}
      />
    );

    const removeBtn = screen.getByRole("button", { name: /^Remove$/i });
    expect(removeBtn).toHaveAttribute("aria-expanded", "false");
    expect(removeBtn).not.toHaveAttribute("aria-controls");

    await user.click(removeBtn);
    expect(onToggleConfirmRemove).toHaveBeenCalledTimes(1);

    rerender(
      <DownloadQueueBulkBar
        selectedCount={2}
        clientName="Transmission"
        disabled={false}
        confirmingRemove={true}
        onToggleConfirmRemove={onToggleConfirmRemove}
        onCancelConfirmRemove={onCancelConfirmRemove}
        onBulkAction={onBulkAction}
        onClearSelection={vi.fn()}
      />
    );

    expect(removeBtn).toHaveAttribute("aria-expanded", "true");
    const controlsId = removeBtn.getAttribute("aria-controls");
    expect(controlsId).toBeTruthy();
    expect(document.getElementById(controlsId!)).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Remove torrents only/i })
    );
    expect(onBulkAction).toHaveBeenCalledWith("remove", false);

    await user.click(
      screen.getByRole("button", { name: /Delete torrents & files/i })
    );
    expect(onBulkAction).toHaveBeenCalledWith("remove", true);

    await user.click(screen.getByRole("button", { name: /^Cancel$/i }));
    expect(onCancelConfirmRemove).toHaveBeenCalledTimes(1);
    expect(removeBtn).toHaveFocus();
  });
});
