import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { FileTreeNode } from "@/lib/torrentInspectApi";

import { TorrentFileTreeRow } from "./TorrentFileTreeRow";

describe("TorrentFileTreeRow", () => {
  it("renders folder row, toggles collapse, and toggles folder selection", () => {
    const onToggleFolder = vi.fn();
    const onToggleSelection = vi.fn();
    const folderNode: FileTreeNode = {
      name: "Extras",
      path: "Extras",
      isFolder: true,
      size: 500_000,
      fileCount: 2,
      isSuspicious: true,
      children: [],
    };

    render(
      <TorrentFileTreeRow
        node={folderNode}
        depth={0}
        isCollapsed={true}
        maxFileSize={1_000_000}
        onToggleFolder={onToggleFolder}
        selectionEnabled={true}
        checkedState="indeterminate"
        onToggleSelection={onToggleSelection}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Extras/i }));
    expect(onToggleFolder).toHaveBeenCalledWith("Extras");

    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select folder Extras" })
    );
    expect(onToggleSelection).toHaveBeenCalledWith(folderNode);
  });

  it("renders file row and toggles file selection", () => {
    const onToggleSelection = vi.fn();
    const fileNode: FileTreeNode = {
      name: "readme.exe",
      path: "Extras/readme.exe",
      isFolder: false,
      size: 250_000,
      fileCount: 1,
      fileIndex: 0,
      isSuspicious: true,
      children: [],
    };

    render(
      <TorrentFileTreeRow
        node={fileNode}
        depth={1}
        isCollapsed={false}
        maxFileSize={1_000_000}
        onToggleFolder={vi.fn()}
        selectionEnabled={true}
        checkedState="unchecked"
        onToggleSelection={onToggleSelection}
      />
    );

    expect(screen.getByText("Suspicious")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select file readme.exe" })
    );
    expect(onToggleSelection).toHaveBeenCalledWith(fileNode);
  });
});
