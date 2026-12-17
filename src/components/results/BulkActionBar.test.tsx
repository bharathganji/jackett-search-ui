import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { BulkActionBar } from "./BulkActionBar";

const sampleResults: JackettSearchResult[] = [
  {
    Title: "Dune.2024.1080p",
    IndexerId: "1337x",
    Size: 4 * 1024 ** 3,
    Seeders: 100,
    Leechers: 5,
    InfoHash: "aaa111",
    Year: 2024,
    MagnetUri: "magnet:?xt=urn:btih:aaa111",
    Link: "https://example.com/1",
    Details: "https://example.com/details/1",
  },
  {
    Title: "Arrival.2016.1080p",
    IndexerId: "yts",
    Size: 3 * 1024 ** 3,
    Seeders: 80,
    Leechers: 2,
    InfoHash: "bbb222",
    Year: 2016,
    MagnetUri: "magnet:?xt=urn:btih:bbb222",
    Link: "https://example.com/2",
    Details: "https://example.com/details/2",
  },
];

describe("BulkActionBar", () => {
  it("sets --sticky-bar-height when visible, clears it on unmount, and wires bulk actions", async () => {
    const user = userEvent.setup();
    const onBulkCopyMagnets = vi.fn();
    const onClearSelection = vi.fn();

    const { unmount } = render(
      <BulkActionBar
        selectedVisibleResults={sampleResults}
        batchSending={false}
        compareBtnRef={{ current: null }}
        onOpenCompare={vi.fn()}
        onBulkCopyMagnets={onBulkCopyMagnets}
        onClearSelection={onClearSelection}
        announcePolite={vi.fn()}
      />
    );

    expect(
      document.documentElement.style.getPropertyValue("--sticky-bar-height")
    ).toBe("5rem");

    await user.click(screen.getByRole("button", { name: /Copy magnets/i }));
    expect(onBulkCopyMagnets).toHaveBeenCalledWith(sampleResults);

    await user.click(screen.getByRole("button", { name: /Clear selection/i }));
    expect(onClearSelection).toHaveBeenCalledTimes(1);

    unmount();
    expect(
      document.documentElement.style.getPropertyValue("--sticky-bar-height")
    ).toBe("");
  });
});
