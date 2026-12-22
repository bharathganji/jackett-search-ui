import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DownloadClientInfo } from "@/lib/api";

import { QueueOrganizePopover } from "./QueueOrganizePopover";

const QBIT_CLIENT: DownloadClientInfo = {
  id: "qbit",
  type: "qbittorrent",
  name: "qBittorrent",
  configured: true,
  reachable: true,
  categories: ["movies", "tv"],
  category_save_paths: {},
  available_tags: ["4k", "hdr"],
  default_save_path: "/downloads",
  default_category: null,
  default_tags: [],
  default_paused: false,
  supports_categories: true,
  supports_tags: true,
  supports_paused: true,
  supports_save_path: true,
};

const TRANSMISSION_CLIENT: DownloadClientInfo = {
  ...QBIT_CLIENT,
  id: "tr",
  type: "transmission",
  name: "Transmission",
  categories: [],
  supports_categories: false,
  supports_tags: true,
};

describe("QueueOrganizePopover", () => {
  it("submits modified category, tags, and save_path for qBittorrent", async () => {
    const onUpdateMetadata = vi.fn().mockResolvedValue(true);
    const onPriorityAction = vi.fn();
    const onClose = vi.fn();

    render(
      <QueueOrganizePopover
        id="org-1"
        client={QBIT_CLIENT}
        hashes={["h1"]}
        initialCategory="movies"
        initialTags={["old"]}
        initialSavePath="/downloads/movies"
        onUpdateMetadata={onUpdateMetadata}
        onPriorityAction={onPriorityAction}
        onClose={onClose}
      />
    );

    fireEvent.change(screen.getByLabelText("Category"), {
      target: { value: "tv" },
    });
    fireEvent.click(screen.getByRole("button", { name: "+4k" }));
    fireEvent.click(screen.getByRole("button", { name: "-old" }));
    fireEvent.change(screen.getByLabelText("Move location (save path)"), {
      target: { value: "/data/tv" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Toggle sequential" }));
    expect(onPriorityAction).toHaveBeenCalledWith("toggle_sequential");

    fireEvent.click(screen.getByRole("button", { name: "Apply changes" }));
    await waitFor(() => {
      expect(onUpdateMetadata).toHaveBeenCalledWith({
        hashes: ["h1"],
        category: "tv",
        add_tags: ["4k"],
        remove_tags: ["old"],
        save_path: "/data/tv",
      });
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("hides category and sequential toggle on Transmission", () => {
    render(
      <QueueOrganizePopover
        id="org-tr"
        client={TRANSMISSION_CLIENT}
        hashes={["h1"]}
        onUpdateMetadata={vi.fn().mockResolvedValue(true)}
        onPriorityAction={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.queryByLabelText("Category")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Toggle sequential" })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Move to top" })
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Add tags")).toBeInTheDocument();
  });

  it("associates per-field inline errors when submitting multiple invalid limits", () => {
    const onUpdateMetadata = vi.fn().mockResolvedValue(true);

    render(
      <QueueOrganizePopover
        id="org-err"
        client={QBIT_CLIENT}
        hashes={["h1"]}
        onUpdateMetadata={onUpdateMetadata}
        onClose={vi.fn()}
      />
    );

    const ratioInput = screen.getByLabelText("Ratio Limit");
    const seedInput = screen.getByLabelText("Seed Time (min)");

    fireEvent.change(ratioInput, { target: { value: "-1" } });
    fireEvent.change(seedInput, { target: { value: "1.5" } });
    fireEvent.submit(
      screen.getByRole("form", { name: "Organize torrent settings" })
    );

    expect(onUpdateMetadata).not.toHaveBeenCalled();
    expect(ratioInput).toHaveAttribute("aria-invalid", "true");
    expect(seedInput).toHaveAttribute("aria-invalid", "true");

    const ratioErrId = ratioInput.getAttribute("aria-describedby");
    const seedErrId = seedInput.getAttribute("aria-describedby");
    expect(ratioErrId).toBeTruthy();
    expect(seedErrId).toBeTruthy();
    expect(ratioErrId).not.toBe(seedErrId);
    expect(document.getElementById(ratioErrId!)).toHaveTextContent(
      "Must be 0 or greater"
    );
    expect(document.getElementById(seedErrId!)).toHaveTextContent(
      "Must be a whole number >= 0"
    );

    // Editing Ratio Limit clears only Ratio Limit error
    fireEvent.change(ratioInput, { target: { value: "2" } });
    expect(ratioInput).not.toHaveAttribute("aria-invalid");
    expect(seedInput).toHaveAttribute("aria-invalid", "true");
  });
});
