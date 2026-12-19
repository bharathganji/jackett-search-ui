import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TorrentFilesSelectionBar } from "./TorrentFilesSelectionBar";

describe("TorrentFilesSelectionBar", () => {
  it("renders selected count and triggers quick actions", () => {
    const onSelectAll = vi.fn();
    const onSelectMatching = vi.fn();
    const onDeselectMatching = vi.fn();
    const onSkipSuspicious = vi.fn();

    render(
      <TorrentFilesSelectionBar
        totalCount={5}
        selectedCount={3}
        selectedBytes={2 * 1024 ** 3}
        hasActiveFilter={true}
        matchingCount={2}
        suspiciousCount={1}
        allSuspiciousSkipped={false}
        onSelectAll={onSelectAll}
        onSelectMatching={onSelectMatching}
        onDeselectMatching={onDeselectMatching}
        onSkipSuspicious={onSkipSuspicious}
      />
    );

    expect(screen.getByText(/3 of 5 files selected/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Select all/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Select matching/i }));
    fireEvent.click(screen.getByRole("button", { name: /Deselect matching/i }));
    fireEvent.click(screen.getByRole("button", { name: /Skip suspicious/i }));

    expect(onSelectAll).toHaveBeenCalledTimes(1);
    expect(onSelectMatching).toHaveBeenCalledTimes(1);
    expect(onDeselectMatching).toHaveBeenCalledTimes(1);
    expect(onSkipSuspicious).toHaveBeenCalledTimes(1);
  });

  it("shows warning when 0 files selected and disables Skip suspicious when already skipped", () => {
    render(
      <TorrentFilesSelectionBar
        totalCount={2}
        selectedCount={0}
        selectedBytes={0}
        hasActiveFilter={false}
        matchingCount={2}
        suspiciousCount={1}
        allSuspiciousSkipped={true}
        onSelectAll={vi.fn()}
        onSelectMatching={vi.fn()}
        onDeselectMatching={vi.fn()}
        onSkipSuspicious={vi.fn()}
      />
    );

    expect(
      screen.getByText(/Select at least 1 file to send/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Suspicious skipped/i })
    ).toBeDisabled();
  });
});
