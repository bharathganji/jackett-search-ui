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

  it("cancels save-search feedback timer on unmount without leaving pending timers", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");
    const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");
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
    const nameInput = screen.getByLabelText("Saved search name");
    fireEvent.change(nameInput, { target: { value: "Ubuntu ISOs" } });

    setTimeoutSpy.mockClear();
    clearTimeoutSpy.mockClear();
    fireEvent.click(screen.getByRole("button", { name: /Save recipe/i }));

    expect(onSaveSearch).toHaveBeenCalledWith("Ubuntu ISOs");
    expect(screen.getByText("Saved")).toBeInTheDocument();

    const saveTimerCallIndex = setTimeoutSpy.mock.calls.findIndex(
      ([, delay]) => delay === 1600
    );
    expect(saveTimerCallIndex).toBeGreaterThanOrEqual(0);
    const saveTimerId = setTimeoutSpy.mock.results[saveTimerCallIndex]?.value;

    unmount();

    expect(clearTimeoutSpy).toHaveBeenCalledWith(saveTimerId);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    setTimeoutSpy.mockRestore();
    clearTimeoutSpy.mockRestore();
  });
});
