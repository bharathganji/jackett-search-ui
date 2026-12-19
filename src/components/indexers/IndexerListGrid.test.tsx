import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FetchTimeoutError } from "@/lib/fetchWithTimeout";
import * as indexerApi from "@/lib/indexerApi";
import type { Indexer } from "@/types/indexer";

import { IndexerListGrid } from "./IndexerListGrid";

const indexers: Indexer[] = [
  { id: "1337x", name: "1337x", site_link: "https://1337x.to" },
  { id: "nyaa", name: "Nyaa", site_link: "https://nyaa.si" },
];

describe("IndexerListGrid", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders indexer cards, applies healthOverride badge, and toggles selection", async () => {
    const onToggleIndexer = vi.fn();
    const user = userEvent.setup();

    const { rerender } = render(
      <IndexerListGrid
        filteredIndexers={indexers}
        selectedIndexers={["1337x"]}
        healthOverrides={{}}
        onToggleIndexer={onToggleIndexer}
      />
    );

    expect(
      screen.getByRole("checkbox", { name: /1337x/i })
    ).toBeInTheDocument();
    expect(screen.getByText("Nyaa")).toBeInTheDocument();

    await user.click(screen.getByText("Nyaa"));
    expect(onToggleIndexer).toHaveBeenCalledWith("nyaa");

    rerender(
      <IndexerListGrid
        filteredIndexers={indexers}
        selectedIndexers={["1337x"]}
        healthOverrides={{
          "1337x": {
            circuit_state: "open",
            cooldown_remaining_s: 45,
            consecutive_failures: 3,
            last_error: "Timeout",
          },
        }}
        onToggleIndexer={onToggleIndexer}
      />
    );

    expect(screen.getByText(/cooldown/i)).toBeInTheDocument();
  });

  it("recovers from FetchTimeoutError and allows immediate retry", async () => {
    const user = userEvent.setup();
    const testSpy = vi
      .spyOn(indexerApi, "testIndexer")
      .mockRejectedValueOnce(
        new FetchTimeoutError("Request timed out while testing indexer")
      )
      .mockResolvedValueOnce({
        id: "1337x",
        status: "ok",
        latency_ms: 85,
        error: null,
        circuit_state: "closed",
        cooldown_remaining_s: 0,
        consecutive_failures: 0,
      });

    render(
      <IndexerListGrid
        filteredIndexers={indexers}
        selectedIndexers={[]}
        onToggleIndexer={vi.fn()}
      />
    );

    const testBtn = screen.getByRole("button", { name: /test 1337x/i });
    await user.click(testBtn);

    await waitFor(() =>
      expect(
        screen.getByText(/Request timed out while testing indexer/i)
      ).toBeInTheDocument()
    );
    expect(testBtn).not.toBeDisabled();

    await user.click(testBtn);
    await waitFor(() => expect(screen.getByText(/85 ms/i)).toBeInTheDocument());
    expect(testSpy).toHaveBeenCalledTimes(2);
  });

  it("aborts all in-flight indexer tests on unmount without errors", async () => {
    const user = userEvent.setup();
    const signals: Array<AbortSignal | undefined> = [];
    vi.spyOn(indexerApi, "testIndexer").mockImplementation((_id, signal) => {
      signals.push(signal);
      return new Promise((_resolve, reject) => {
        signal?.addEventListener("abort", () => {
          const err = new Error("The operation was aborted.");
          err.name = "AbortError";
          reject(err);
        });
      });
    });

    const { unmount } = render(
      <IndexerListGrid
        filteredIndexers={indexers}
        selectedIndexers={[]}
        onToggleIndexer={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: /test 1337x/i }));
    await user.click(screen.getByRole("button", { name: /test nyaa/i }));

    expect(signals).toHaveLength(2);
    expect(signals.every((s) => s && !s.aborted)).toBe(true);

    unmount();
    expect(signals.every((s) => s?.aborted === true)).toBe(true);
  });
});
