import { afterEach, describe, expect, it, vi } from "vitest";

import { setDownloadSpeedLimit } from "./downloadSpeedLimitApi";

describe("downloadSpeedLimitApi", () => {
  afterEach(() => {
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
});
