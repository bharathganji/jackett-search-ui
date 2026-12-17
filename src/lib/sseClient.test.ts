import { afterEach, describe, expect, it, vi } from "vitest";

import {
  type SSEFrame,
  SSEHttpError,
  SSETimeoutError,
  createSSEParser,
  streamSSE,
} from "./sseClient";

function makeStream(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
}

describe("createSSEParser", () => {
  it("parses unnamed message frames across arbitrary chunk boundaries", () => {
    const frames: SSEFrame[] = [];
    const parser = createSSEParser((f) => frames.push(f));

    parser.feed('data: {"Title":"Ub');
    parser.feed('untu 24.04","year":2024}\n');
    parser.feed("\n");

    expect(frames).toEqual([
      { event: "message", data: '{"Title":"Ubuntu 24.04","year":2024}' },
    ]);
  });

  it("handles \\r\\n\\r\\n delimiters even when \\r\\n is split across chunks", () => {
    const frames: SSEFrame[] = [];
    const parser = createSSEParser((f) => frames.push(f));

    parser.feed("event: indexer_complete\r");
    parser.feed("\ndata: 1337x\r");
    parser.feed("\n\r");
    parser.feed("\n");

    expect(frames).toEqual([{ event: "indexer_complete", data: "1337x" }]);
  });

  it("joins multi-line data fields with newlines and ignores comments", () => {
    const frames: SSEFrame[] = [];
    const parser = createSSEParser((f) => frames.push(f));

    parser.feed(
      ": keep-alive\nevent: indexer_error\ndata: tracker1: timeout\ndata: second line\n\n"
    );

    expect(frames).toEqual([
      {
        event: "indexer_error",
        data: "tracker1: timeout\nsecond line",
      },
    ]);
  });

  it("parses search_complete, error, and legacy close events", () => {
    const frames: SSEFrame[] = [];
    const parser = createSSEParser((f) => frames.push(f));

    parser.feed(
      'event: error\ndata: Upstream failure\n\nevent: search_complete\ndata: {"completed":["a"],"failed":[]}\n\nevent: close\ndata: done\n\n'
    );

    expect(frames).toEqual([
      { event: "error", data: "Upstream failure" },
      { event: "search_complete", data: '{"completed":["a"],"failed":[]}' },
      { event: "close", data: "done" },
    ]);
  });
});

describe("streamSSE", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("omits Authorization header when VITE_API_AUTH_TOKEN is unset", async () => {
    vi.stubEnv("VITE_API_AUTH_TOKEN", "");

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(makeStream(["event: search_complete\ndata: {}\n\n"]), {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const frames: SSEFrame[] = [];
    const controller = new AbortController();

    await streamSSE({
      url: "https://api.example.com/search?query=ubuntu",
      signal: controller.signal,
      onEvent: (f) => frames.push(f),
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = init.headers as Record<string, string>;
    expect(headers.Accept).toBe("text/event-stream");
    expect(headers.Authorization).toBeUndefined();
    expect(frames).toHaveLength(1);
  });

  it("attaches Authorization Bearer header when VITE_API_AUTH_TOKEN is configured", async () => {
    vi.stubEnv("VITE_API_AUTH_TOKEN", "secret-token-123");

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(makeStream(["event: search_complete\ndata: {}\n\n"]), {
        status: 200,
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    await streamSSE({
      url: "https://api.example.com/search/multiple?query=test",
      method: "POST",
      body: { indexer_ids: ["a", "b"] },
      signal: new AbortController().signal,
      onEvent: () => {},
    });

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer secret-token-123");
    expect(headers["Content-Type"]).toBe("application/json");
  });

  it("parses FastAPI detail and surfaces 401/403 clearly", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: "Invalid bearer token" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      streamSSE({
        url: "https://api.example.com/search?query=test",
        signal: new AbortController().signal,
        onEvent: () => {},
      })
    ).rejects.toThrow(/Authentication failed \(401\): Invalid bearer token/);
  });

  it("parses FastAPI detail on HTTP 400/500 errors", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: "Query parameter is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      streamSSE({
        url: "https://api.example.com/search?query=",
        signal: new AbortController().signal,
        onEvent: () => {},
      })
    ).rejects.toBeInstanceOf(SSEHttpError);
  });

  it("keeps streams alive past 60s when periodic events reset the inactivity timer", async () => {
    vi.useFakeTimers();

    const encoder = new TextEncoder();
    let streamController: ReadableStreamDefaultController<Uint8Array> | null =
      null;
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        streamController = c;
      },
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(body, { status: 200 }))
    );

    const frames: SSEFrame[] = [];
    const promise = streamSSE({
      url: "https://api.example.com/search?query=slow",
      signal: new AbortController().signal,
      inactivityTimeoutMs: 70_000,
      onEvent: (f) => frames.push(f),
    });

    await vi.advanceTimersByTimeAsync(50_000);
    streamController!.enqueue(encoder.encode(": keepalive\n\n"));

    await vi.advanceTimersByTimeAsync(50_000);
    streamController!.enqueue(
      encoder.encode('event: search_complete\ndata: {"completed":["a"]}\n\n')
    );
    streamController!.close();

    await promise;
    expect(frames).toEqual([
      { event: "search_complete", data: '{"completed":["a"]}' },
    ]);
  });

  it("throws SSETimeoutError when inactivity timeout elapses", async () => {
    vi.useFakeTimers();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(
        (_url: string, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              const err = new Error("Aborted");
              err.name = "AbortError";
              reject(err);
            });
          })
      )
    );

    const promise = streamSSE({
      url: "https://api.example.com/search?query=hung",
      signal: new AbortController().signal,
      inactivityTimeoutMs: 5_000,
      onEvent: () => {},
    });

    const assertion = expect(promise).rejects.toBeInstanceOf(SSETimeoutError);
    await vi.advanceTimersByTimeAsync(5_100);
    await assertion;
  });
});
