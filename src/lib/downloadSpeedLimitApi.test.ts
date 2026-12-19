import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DOWNLOAD_SPEED_LIMIT_TIMEOUT_MS,
  setDownloadSpeedLimit,
} from "./downloadSpeedLimitApi";
import { FetchTimeoutError } from "./fetchWithTimeout";

describe("downloadSpeedLimitApi", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("POSTs alt-speed toggle payload and returns parsed response", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ client_id: "qbt-main", alt_speed_enabled: true }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const result = await setDownloadSpeedLimit({
      client_id: "qbt-main",
      alt_speed_enabled: true,
    });

    expect(result).toEqual({
      client_id: "qbt-main",
      alt_speed_enabled: true,
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\/downloads\/speed-limit$/),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          client_id: "qbt-main",
          alt_speed_enabled: true,
        }),
      })
    );
  });

  it("throws parsed API error message when response is not ok", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ detail: "Client does not support alt speed" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      )
    );

    await expect(
      setDownloadSpeedLimit({ client_id: "qbt-main", alt_speed_enabled: false })
    ).rejects.toThrow("Client does not support alt speed");
  });

  it("throws FetchTimeoutError when speed limit request hangs past timeout", async () => {
    vi.useFakeTimers();
    vi.spyOn(globalThis, "fetch").mockImplementation(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        })
    );

    const pending = setDownloadSpeedLimit({
      client_id: "qbt-main",
      alt_speed_enabled: true,
    });
    const assertion = expect(pending).rejects.toThrow(FetchTimeoutError);
    await vi.advanceTimersByTimeAsync(DOWNLOAD_SPEED_LIMIT_TIMEOUT_MS + 10);
    await assertion;
  });

  it("aborts with AbortError when caller signal aborts", async () => {
    const controller = new AbortController();
    vi.spyOn(globalThis, "fetch").mockImplementation(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("The operation was aborted.");
            err.name = "AbortError";
            reject(err);
          });
        })
    );

    const pending = setDownloadSpeedLimit(
      { client_id: "qbt-main", alt_speed_enabled: true },
      controller.signal
    );
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
});
