import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { ResultsMobileCard } from "./ResultsMobileCard";

const baseResult: JackettSearchResult = {
  Title: "Fedora 40 Workstation",
  Link: "magnet:?xt=urn:btih:fed40",
  InfoHash: "fed40",
  Seeders: 88,
  Leechers: 12,
  Size: 3 * 1024 ** 3,
  IndexerId: "yts",
  Year: 2024,
  Details: "https://yts.example/details/40",
  CategoryDesc: "OS",
  DownloadVolumeFactor: 0,
};

describe("ResultsMobileCard", () => {
  it("renders mobile metadata pills and triggers copy, select, save, and inspect callbacks", async () => {
    const user = userEvent.setup();
    const onCopy = vi.fn();
    const onToggleSelect = vi.fn();
    const onToggleSave = vi.fn();
    const onInspectDetails = vi.fn();

    render(
      <ResultsMobileCard
        result={baseResult}
        rowIndex={2}
        rowId="yts::fed40"
        copiedType={null}
        onCopy={onCopy}
        onToggleSelect={onToggleSelect}
        onToggleSave={onToggleSave}
        onInspectDetails={onInspectDetails}
      />
    );

    expect(screen.getByText("88 seeds")).toBeInTheDocument();
    expect(screen.getByText("12 leeches")).toBeInTheDocument();
    expect(screen.getByText("Freeleech")).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: /select Fedora/i }));
    expect(onToggleSelect).toHaveBeenCalledWith("yts::fed40", 2, false);

    await user.click(screen.getByRole("button", { name: /copy magnet link/i }));
    expect(onCopy).toHaveBeenCalledWith(
      "magnet",
      "magnet:?xt=urn:btih:fed40",
      "yts::fed40"
    );

    await user.click(screen.getByRole("button", { name: /save Fedora/i }));
    expect(onToggleSave).toHaveBeenCalledWith(baseResult);

    await user.click(
      screen.getByRole("button", { name: "Fedora 40 Workstation" })
    );
    expect(onInspectDetails).toHaveBeenCalledWith(
      baseResult,
      expect.any(HTMLElement)
    );
  });

  it("shows Copied! feedback state and handles HTTP torrent download links", () => {
    const { rerender } = render(
      <ResultsMobileCard
        result={baseResult}
        rowIndex={0}
        copiedType="magnet"
        onCopy={vi.fn()}
      />
    );

    expect(screen.getByText("Copied!")).toBeInTheDocument();

    rerender(
      <ResultsMobileCard
        result={{
          ...baseResult,
          Link: "https://tracker.example/fedora.torrent",
          MagnetUri: null,
          DownloadLink: null,
        }}
        rowIndex={0}
        copiedType={null}
        onCopy={vi.fn()}
      />
    );

    expect(
      screen.getByRole("link", { name: /download torrent for Fedora/i })
    ).toHaveAttribute(
      "href",
      "/api/downloads/torrent?url=https%3A%2F%2Ftracker.example%2Ffedora.torrent&filename=Fedora+40+Workstation"
    );
  });
});
