import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { CompareTorrentsModal } from "./CompareTorrentsModal";

function makeItem(index: number): JackettSearchResult {
  return {
    Title: `Release.${index}.2024.2160p.BluRay.HEVC-GRP${index}`,
    IndexerId: `tracker-${index}`,
    Size: (index + 1) * 5_000_000_000,
    Seeders: (index + 1) * 25,
    Leechers: index + 2,
    Grabs: 100 * index,
    DownloadVolumeFactor: index === 1 ? 0 : 1,
    InfoHash: `hash-${index}`,
    Year: 2024,
    MagnetUri: `magnet:?xt=urn:btih:000000000000000000000000000000000000000${index}`,
    Link: `https://tracker-${index}.example/dl/${index}.torrent`,
    Details: `https://tracker-${index}.example/details/${index}`,
  };
}

describe("CompareTorrentsModal", () => {
  it("renders side-by-side comparison for 2-4 torrents and invokes actions", () => {
    const onClose = vi.fn();
    const onCopy = vi.fn();
    const onSendToClient = vi.fn();
    const items = [makeItem(1), makeItem(2)];

    render(
      <CompareTorrentsModal
        open={true}
        items={items}
        onClose={onClose}
        onCopy={onCopy}
        onSendToClient={onSendToClient}
        activeClientName="qBittorrent"
      />
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Compare Torrents (2)")).toBeInTheDocument();
    expect(screen.getByText("Freeleech")).toBeInTheDocument();

    const scrollRegion = screen.getByRole("region", {
      name: "Torrent comparison table",
    });
    expect(scrollRegion).toHaveAttribute("tabindex", "0");

    const table = screen.getByRole("table", {
      name: /comparison of 2 selected torrents/i,
    });
    expect(table.querySelector("caption")).toBeInTheDocument();
    expect(table.querySelectorAll('th[scope="col"]').length).toBe(3);
    expect(table.querySelectorAll('th[scope="row"]').length).toBeGreaterThan(5);

    const sendButtons = screen.getAllByRole("button", {
      name: /Send to qBittorrent: Release\.\d+/i,
    });
    expect(sendButtons).toHaveLength(2);
    fireEvent.click(sendButtons[0]!);
    expect(onSendToClient).toHaveBeenCalledWith(items[0]);

    const copyButtons = screen.getAllByRole("button", {
      name: /Copy magnet for Release\.\d+/i,
    });
    expect(copyButtons).toHaveLength(2);
    fireEvent.click(copyButtons[1]!);
    expect(onCopy).toHaveBeenCalledWith("magnet", items[1]!.MagnetUri);

    const torrentLink = screen.getByRole("link", {
      name: /Download \.torrent for Release\.1/i,
    });
    expect(torrentLink.getAttribute("href")).toContain(
      "/api/downloads/torrent?"
    );
    expect(torrentLink.getAttribute("href")).toContain("filename=Release.1");
  });

  it("caps displayed items at 4 with a truncation notice and closes on Escape", () => {
    const onClose = vi.fn();
    const items = [1, 2, 3, 4, 5, 6].map(makeItem);

    render(
      <CompareTorrentsModal
        open={true}
        items={items}
        onClose={onClose}
        onCopy={vi.fn()}
      />
    );

    expect(screen.getByText("Compare Torrents (4)")).toBeInTheDocument();
    expect(
      screen.getByText(/Showing first 4 of 6 selected releases/i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/Release\.5/)).not.toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders nothing when closed or fewer than 2 items", () => {
    const { container } = render(
      <CompareTorrentsModal
        open={true}
        items={[makeItem(1)]}
        onClose={vi.fn()}
        onCopy={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders Best winner badges and Minimum Ratio, Min Seed Time, Files, and Release Group rows", () => {
    const a: JackettSearchResult = {
      ...makeItem(1),
      MinimumRatio: 0.5,
      MinimumSeedTime: 86400,
      Files: 14,
    };
    const b: JackettSearchResult = {
      ...makeItem(2),
      MinimumRatio: 1.5,
      MinimumSeedTime: 172800,
      Files: 3,
    };

    render(
      <CompareTorrentsModal
        open={true}
        items={[a, b]}
        onClose={vi.fn()}
        onCopy={vi.fn()}
      />
    );

    expect(screen.getByText("Minimum Ratio")).toBeInTheDocument();
    expect(screen.getByText("Min Seed Time")).toBeInTheDocument();
    expect(screen.getByText("Files")).toBeInTheDocument();
    expect(screen.getByText("Release Group")).toBeInTheDocument();
    expect(screen.getByText("GRP1")).toBeInTheDocument();
    expect(screen.getByText("GRP2")).toBeInTheDocument();
    expect(screen.getAllByText("Best").length).toBeGreaterThanOrEqual(4);
  });
});
