import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ApiHttpError,
  FetchTimeoutError,
  fetchWithTimeout,
  isAbortError,
} from "./fetchWithTimeout";

describe("fetchWithTimeout", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("returns the fetch response when it resolves before timeout", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const res = await fetchWithTimeout("https://api.example.com/health", {
      timeoutMs: 5000,
    });
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.signal?.aborted).toBe(false);
  });

  it("throws FetchTimeoutError and aborts the underlying fetch when timeout elapses", async () => {
    vi.useFakeTimers();

    const fetchMock = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const promise = fetchWithTimeout("https://api.example.com/slow", {
      timeoutMs: 2500,
      timeoutMessage: "Custom timeout message",
    });

    const expectation = expect(promise).rejects.toThrow(FetchTimeoutError);
    await vi.advanceTimersByTimeAsync(2500);
    await expectation;
    await expect(promise).rejects.toThrow("Custom timeout message");
  });

  it("rejects immediately with AbortError if caller signal is already aborted", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const caller = new AbortController();
    caller.abort();

    try {
      await fetchWithTimeout("https://api.example.com/test", {
        timeoutMs: 5000,
        signal: caller.signal,
      });
      expect.unreachable("Should have thrown");
    } catch (err) {
      expect(isAbortError(err)).toBe(true);
      expect(err).not.toBeInstanceOf(FetchTimeoutError);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards caller abort as AbortError rather than FetchTimeoutError", async () => {
    const fetchMock = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("Aborted by caller");
            err.name = "AbortError";
            reject(err);
          });
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const caller = new AbortController();
    const promise = fetchWithTimeout("https://api.example.com/test", {
      timeoutMs: 10000,
      signal: caller.signal,
    });

    caller.abort();
    try {
      await promise;
      expect.unreachable("Should have thrown");
    } catch (err) {
      expect(isAbortError(err)).toBe(true);
      expect(err).not.toBeInstanceOf(FetchTimeoutError);
    }
  });

  it("exposes ApiHttpError status and isAbortError helper", () => {
    const httpErr = new ApiHttpError("Bad Gateway", 502);
    expect(httpErr.name).toBe("ApiHttpError");
    expect(httpErr.status).toBe(502);
    expect(httpErr.message).toBe("Bad Gateway");

    expect(isAbortError({ name: "AbortError" })).toBe(true);
    expect(isAbortError(new Error("other"))).toBe(false);
    expect(isAbortError(null)).toBe(false);
  });
});
