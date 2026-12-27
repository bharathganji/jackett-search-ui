import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { ResultsTableRow } from "./ResultsTableRow";

const baseResult: JackettSearchResult = {
  Title: "Ubuntu 24.04 LTS 1080p",
  Link: "magnet:?xt=urn:btih:abc123",
  InfoHash: "abc123",
  Seeders: 42,
  Leechers: 7,
  Size: 2 * 1024 ** 3,
  IndexerId: "1337x",
  Year: 2024,
  Details: "https://1337x.to/torrent/1",
  CategoryDesc: "Software",
  DownloadVolumeFactor: 0,
};

function renderRow(props: Partial<Parameters<typeof ResultsTableRow>[0]> = {}) {
  return render(
    <table>
      <tbody>
        <tr>
          <ResultsTableRow
            result={baseResult}
            rowIndex={0}
            copiedType={null}
            onCopy={vi.fn()}
            {...props}
          />
        </tr>
      </tbody>
    </table>
  );
}

describe("ResultsTableRow", () => {
  it("renders metadata, passes namespaced rowId on copy/select, and invokes bookmark and details handlers", async () => {
    const user = userEvent.setup();
    const onCopy = vi.fn();
    const onToggleSelect = vi.fn();
    const onToggleSave = vi.fn();
    const onInspectDetails = vi.fn();

    renderRow({
      rowId: "1337x::abc123",
      onCopy,
      onToggleSelect,
      onToggleSave,
      onInspectDetails,
    });

    expect(screen.getByText("42")).toBeInTheDocument();
    expect(screen.getByText("Freeleech")).toBeInTheDocument();
    expect(screen.getByText("Software")).toBeInTheDocument();

    await user.click(
      screen.getByRole("checkbox", { name: /select Ubuntu 24\.04/i })
    );
    expect(onToggleSelect).toHaveBeenCalledWith("1337x::abc123", 0, false);

    await user.click(screen.getByRole("button", { name: /copy magnet link/i }));
    expect(onCopy).toHaveBeenCalledWith(
      "magnet",
      "magnet:?xt=urn:btih:abc123",
      "1337x::abc123"
    );

    await user.click(screen.getByRole("button", { name: /save Ubuntu/i }));
    expect(onToggleSave).toHaveBeenCalledWith(baseResult);

    await user.click(
      screen.getByRole("button", { name: "Ubuntu 24.04 LTS 1080p" })
    );
    expect(onInspectDetails).toHaveBeenCalledWith(
      baseResult,
      expect.any(HTMLElement)
    );
  });

  it("renders disabled actions when download and details URLs are unsafe or unavailable", () => {
    renderRow({
      result: {
        ...baseResult,
        Link: "",
        MagnetUri: null,
        DownloadLink: null,
        Details: "javascript:alert(1)",
      },
    });

    expect(
      screen.getByRole("button", { name: /download unavailable/i })
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /source details unavailable/i })
    ).toBeDisabled();
  });

  it("enforces 24px minimum target size with an inner clamped span in compact density", () => {
    renderRow({ rowDensity: "compact" });

    const titleButton = screen.getByRole("button", {
      name: "Ubuntu 24.04 LTS 1080p",
    });
    expect(titleButton).toHaveClass("inline-flex", "min-h-6", "min-w-6");
    expect(titleButton).not.toHaveClass("line-clamp-2");

    const clampedSpan = titleButton.querySelector("span.line-clamp-2");
    expect(clampedSpan).toBeInTheDocument();
    expect(clampedSpan).toHaveClass("break-words");
    expect(clampedSpan).toHaveTextContent("Ubuntu 24.04 LTS 1080p");
  });
});
