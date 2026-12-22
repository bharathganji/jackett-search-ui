import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { ResultsTableRowActions } from "./ResultsTableRowActions";

const sampleResult: JackettSearchResult = {
  Title: "Dune 2021 2160p",
  IndexerId: "idx1",
  Seeders: 50,
  Leechers: 10,
  Size: 5_000_000_000,
  InfoHash: "abc123",
  Year: 2021,
  MagnetUri: "magnet:?xt=urn:btih:abc123",
  Link: "",
  Details: "https://example.com/1",
  PublishDate: "2024-01-01T00:00:00Z",
};

describe("ResultsTableRowActions", () => {
  it("invokes send, copy magnet, and bookmark callbacks", () => {
    const onCopy = vi.fn();
    const onSendToClient = vi.fn();
    const onToggleSave = vi.fn();

    render(
      <table>
        <tbody>
          <tr>
            <ResultsTableRowActions
              result={sampleResult}
              rowId="row-1"
              cellPy="py-3"
              magnetUri="magnet:?xt=urn:btih:abc123"
              downloadUrl={null}
              proxiedDownloadUrl={null}
              isMagnetCopied={false}
              onCopy={onCopy}
              canSend={true}
              onSendToClient={onSendToClient}
              activeClientName="qBittorrent"
              isSendingToClient={false}
              isSentToClient={false}
              isSaved={false}
              onToggleSave={onToggleSave}
            />
          </tr>
        </tbody>
      </table>
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /Send Dune 2021 2160p to qBittorrent/i,
      })
    );
    expect(onSendToClient).toHaveBeenCalledWith(sampleResult);

    fireEvent.click(
      screen.getByRole("button", {
        name: /Copy magnet link for Dune 2021 2160p/i,
      })
    );
    expect(onCopy).toHaveBeenCalledWith(
      "magnet",
      "magnet:?xt=urn:btih:abc123",
      "row-1"
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Save Dune 2021 2160p/i })
    );
    expect(onToggleSave).toHaveBeenCalledWith(sampleResult);
  });
});
