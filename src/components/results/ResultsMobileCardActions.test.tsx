import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { ResultsMobileCardActions } from "./ResultsMobileCardActions";

const sampleResult: JackettSearchResult = {
  Title: "Dune.2021.1080p",
  IndexerId: "tracker-a",
  Link: "https://example.com/a.torrent",
  MagnetUri: "magnet:?xt=urn:btih:1234",
  Details: "https://example.com/details",
  Size: 4 * 1024 ** 3,
  Seeders: 20,
  Leechers: 1,
  InfoHash: "1234",
  Year: 2021,
};

describe("ResultsMobileCardActions", () => {
  it("invokes send, copy magnet, and hide callbacks", () => {
    const onSendToClient = vi.fn();
    const onCopy = vi.fn();
    const onHideResult = vi.fn();

    render(
      <ResultsMobileCardActions
        result={sampleResult}
        rowId="row-1"
        canSend={true}
        isSendingToClient={false}
        isSentToClient={false}
        activeClientName="qBittorrent"
        safeDetailsUrl="https://example.com/details"
        magnetUri="magnet:?xt=urn:btih:1234"
        proxiedDownloadUrl={null}
        downloadUrl={null}
        isMagnetCopied={false}
        onSendToClient={onSendToClient}
        onCopy={onCopy}
        onHideResult={onHideResult}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Send Dune/i }));
    expect(onSendToClient).toHaveBeenCalledWith(sampleResult);

    fireEvent.click(screen.getByRole("button", { name: /Copy magnet link/i }));
    expect(onCopy).toHaveBeenCalledWith(
      "magnet",
      "magnet:?xt=urn:btih:1234",
      "row-1"
    );

    fireEvent.click(screen.getByRole("button", { name: /Hide Dune/i }));
    expect(onHideResult).toHaveBeenCalledWith(sampleResult);
  });
});
