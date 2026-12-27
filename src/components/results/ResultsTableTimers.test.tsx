import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ResultsTable } from "@/components/ResultsTable";
import type { JackettSearchResult } from "@/types/search";

const sampleResults: JackettSearchResult[] = [
  {
    Title: "Ubuntu 24.04 LTS Desktop amd64",
    IndexerId: "ubuntu-idx",
    Size: 4_500_000_000,
    Seeders: 100,
    Leechers: 5,
    Year: 2024,
    InfoHash: "ubuntu2404",
    Link: "",
    Details: "",
    MagnetUri: "magnet:?xt=urn:btih:ubuntu2404",
  },
];

describe("ResultsTable unmount timer safety", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("cancels save-search feedback timer on unmount without leaving pending timers", async () => {
    const onSaveSearch = vi.fn();
    const { unmount } = render(
      <ResultsTable
        results={sampleResults}
        onCopy={vi.fn()}
        searchQuery="ubuntu"
        indexerFilter={{
          selectedIndexerFilters: [],
          onClearIndexerFilters: vi.fn(),
        }}
        savedAndExport={{ onSaveSearch }}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Save search/i }));
    const nameInput = await screen.findByLabelText("Recipe name");
    fireEvent.change(nameInput, { target: { value: "Ubuntu ISOs" } });

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const timersBeforeSave = vi.getTimerCount();
    fireEvent.click(screen.getByRole("button", { name: /Save recipe/i }));

    expect(onSaveSearch).toHaveBeenCalledWith("Ubuntu ISOs");
    expect(screen.getByText("Saved")).toBeInTheDocument();
    expect(vi.getTimerCount()).toBeGreaterThanOrEqual(timersBeforeSave + 1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    vi.useRealTimers();
  });
});
