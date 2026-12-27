import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DownloadClientInfo } from "@/lib/api";

import { DownloadQueueAddPanel } from "./DownloadQueueAddPanel";

const mockClient: DownloadClientInfo = {
  id: "qbit",
  name: "qBittorrent",
  type: "qbittorrent",
  configured: true,
  reachable: true,
  categories: ["movies"],
  category_save_paths: {},
  available_tags: ["auto"],
  default_save_path: "/downloads",
  supports_categories: true,
  supports_tags: true,
  supports_save_path: true,
  supports_paused: true,
  default_category: "movies",
  default_tags: ["auto"],
  default_paused: false,
};

describe("DownloadQueueAddPanel", () => {
  it("validates pasted links and submits valid items via onSendRawLinks", async () => {
    const onSendRawLinks = vi.fn().mockResolvedValue({
      client_id: "qbit",
      queued: 1,
      duplicates: 0,
      failed: 0,
      results: [
        { index: 0, id: "1", title: "Dune", status: "queued", error: null },
      ],
    });
    const onAdded = vi.fn();
    const onClose = vi.fn();

    render(
      <DownloadQueueAddPanel
        activeClient={mockClient}
        onClose={onClose}
        onAdded={onAdded}
        onSendRawLinks={onSendRawLinks}
      />
    );

    const textarea = screen.getByLabelText(/Paste magnet URIs/i);
    fireEvent.change(textarea, {
      target: {
        value:
          "magnet:?xt=urn:btih:1234567890abcdef1234567890abcdef12345678&dn=Dune\nhttps://other.example/nope.torrent",
      },
    });

    expect(screen.getByText(/1 line skipped/i)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Send 1 to qBittorrent/i })
    );

    await waitFor(() => {
      expect(onSendRawLinks).toHaveBeenCalledWith(
        "qbit",
        [
          {
            title: "Dune",
            magnet_uri:
              "magnet:?xt=urn:btih:1234567890abcdef1234567890abcdef12345678&dn=Dune",
          },
        ],
        expect.objectContaining({
          category: "movies",
          tags: ["auto"],
          paused: false,
        })
      );
      expect(onAdded).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
