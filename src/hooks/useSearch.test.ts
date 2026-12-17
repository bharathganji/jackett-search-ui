import { StrictMode } from "react";

import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { IndexerSelectionState } from "@/types/indexer";
import type { JackettSearchResult } from "@/types/search";

import * as mirrorGrouping from "../lib/mirrorGrouping";
import { useSearch } from "./useSearch";
import { useSearchCache } from "./useSearchCache";

function sseResponse(payload: string, status = 200): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(payload));
      controller.close();
    },
  });
  return new Response(stream, {
    status,
    headers: { "Content-Type": "text/event-stream" },
  });
}

describe("useSearch", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("populates 5-minute cache on search_complete and serves cached results with 0 network requests", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");

    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        sseResponse(
          'data: {"Title":"Ubuntu 24.04","Link":"magnet:?xt=1","InfoHash":"h1","Seeders":100,"Leechers":5,"Size":1000,"IndexerId":"1337x","year":2024,"Details":"https://e.com"}\n\n' +
            "event: indexer_complete\ndata: 1337x\n\n" +
            'event: search_complete\ndata: {"completed":["1337x"],"failed":[],"results_count":1}\n\n'
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const setResults = vi.fn();
    const setLoading = vi.fn();
    const setError = vi.fn();
    const setInfo = vi.fn();
    const processBatch = vi.fn();
    const addResultToBatch = vi.fn();
    const cleanupBatches = vi.fn();

    const selectedIndexers = ["z-tracker", "a-tracker"];
    const selection: IndexerSelectionState = {
      searchMode: "selected",
      selectedIndexers,
    };

    const { result } = renderHook(() => {
      const cache = useSearchCache();
      return useSearch({
        indexerSelection: selection,
        setResults,
        setLoading,
        setError,
        setInfo,
        getCachedResults: cache.getCachedResults,
        setCachedResults: cache.setCachedResults,
        processBatch,
        addResultToBatch,
        cleanupBatches,
      });
    });

    await act(async () => {
      result.current.fetchDataJackett("ubuntu");
    });

    await waitFor(() => expect(setLoading).toHaveBeenLastCalledWith(false));

    // Must not mutate React state array in place
    expect(selectedIndexers).toEqual(["z-tracker", "a-tracker"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://api.example.com/search/multiple?query=ubuntu&include_mirrors=true"
    );

    // Normalized lowercase `year` -> `Year`
    const pushedResult = addResultToBatch.mock
      .calls[0]?.[0] as JackettSearchResult;
    expect(pushedResult.Year).toBe(2024);

    // Second identical search hits cache with zero additional network requests
    await act(async () => {
      result.current.fetchDataJackett("ubuntu");
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(setResults).toHaveBeenLastCalledWith([pushedResult]);
  });

  it("supports legacy close event as clean stream completion", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          sseResponse(
            'data: {"Title":"Debian 12","Link":"magnet:?xt=2","InfoHash":"h2","Seeders":50,"Leechers":2,"Size":500,"IndexerId":"1337x","Year":2023,"Details":"https://e.com"}\n\n' +
              "event: close\ndata: done\n\n"
          )
        )
    );

    const setCachedResults = vi.fn();
    const setLoading = vi.fn();
    const setError = vi.fn();

    const { result } = renderHook(() =>
      useSearch({
        indexerSelection: { searchMode: "all", selectedIndexers: [] },
        setResults: vi.fn(),
        setLoading,
        setError,
        setInfo: vi.fn(),
        getCachedResults: () => null,
        setCachedResults,
        processBatch: vi.fn(),
        addResultToBatch: vi.fn(),
        cleanupBatches: vi.fn(),
      })
    );

    await act(async () => {
      result.current.fetchDataJackett("debian");
    });

    await waitFor(() => expect(setLoading).toHaveBeenLastCalledWith(false));
    expect(setError).toHaveBeenLastCalledWith(null);
    expect(setCachedResults).toHaveBeenCalledTimes(1);
  });

  it("tracks per-indexer errors without aborting stream and does not cache partial failures", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          sseResponse(
            'data: {"Title":"Result 1","Link":"magnet:?xt=1","InfoHash":"h1","Seeders":10,"Leechers":1,"Size":100,"IndexerId":"good-idx","Year":2024,"Details":"https://e.com"}\n\n' +
              "event: indexer_complete\ndata: good-idx\n\n" +
              "event: indexer_error\ndata: bad-idx: Connection timed out\n\n" +
              'event: search_complete\ndata: {"completed":["good-idx"],"failed":["bad-idx"],"results_count":1}\n\n'
          )
        )
    );

    const setCachedResults = vi.fn();
    const setInfo = vi.fn();
    const setLoading = vi.fn();

    const { result } = renderHook(() =>
      useSearch({
        indexerSelection: { searchMode: "all", selectedIndexers: [] },
        indexers: [
          { id: "good-idx", site_link: "https://good.example" },
          { id: "bad-idx", site_link: "https://bad.example" },
        ],
        setResults: vi.fn(),
        setLoading,
        setError: vi.fn(),
        setInfo,
        getCachedResults: () => null,
        setCachedResults,
        processBatch: vi.fn(),
        addResultToBatch: vi.fn(),
        cleanupBatches: vi.fn(),
      })
    );

    await act(async () => {
      result.current.fetchDataJackett("test");
    });

    await waitFor(() => expect(setLoading).toHaveBeenLastCalledWith(false));
    expect(result.current.indexerStatuses["good-idx"]?.status).toBe("complete");
    expect(result.current.indexerStatuses["bad-idx"]?.status).toBe("failed");
    expect(result.current.indexerStatuses["bad-idx"]?.error).toContain(
      "Connection timed out"
    );
    expect(setCachedResults).not.toHaveBeenCalled();
    expect(setInfo).toHaveBeenCalledWith(expect.stringContaining("bad-idx"));
  });

  it("surfaces unexpected EOF and server event: error without caching", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          sseResponse("event: error\ndata: Jackett API key rejected\n\n")
        )
    );

    const setError = vi.fn();
    const setCachedResults = vi.fn();
    const setLoading = vi.fn();

    const { result } = renderHook(() =>
      useSearch({
        indexerSelection: { searchMode: "all", selectedIndexers: [] },
        setResults: vi.fn(),
        setLoading,
        setError,
        setInfo: vi.fn(),
        getCachedResults: () => null,
        setCachedResults,
        processBatch: vi.fn(),
        addResultToBatch: vi.fn(),
        cleanupBatches: vi.fn(),
      })
    );

    await act(async () => {
      result.current.fetchDataJackett("boom");
    });

    await waitFor(() =>
      expect(setError).toHaveBeenCalledWith("Jackett API key rejected")
    );
    expect(setCachedResults).not.toHaveBeenCalled();
  });

  it("reconciles pending indexers to failed on event: error, unexpected EOF, timeout, and network error while preserving completed ones", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const indexers = [
      { id: "done-idx", site_link: "https://done.example" },
      { id: "slow-idx", site_link: "https://slow.example" },
    ];

    // 1. Unexpected EOF
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          sseResponse(
            'data: {"Title":"R1","Link":"magnet:?xt=1","InfoHash":"h1","Seeders":10,"Leechers":1,"Size":100,"IndexerId":"done-idx","Year":2024,"Details":"https://e.com"}\n\n' +
              "event: indexer_complete\ndata: done-idx\n\n"
          )
        )
        // 2. Network error
        .mockRejectedValueOnce(new Error("Network down"))
    );

    const setError = vi.fn();
    const setLoading = vi.fn();

    const { result } = renderHook(() =>
      useSearch({
        indexerSelection: { searchMode: "all", selectedIndexers: [] },
        indexers,
        setResults: vi.fn(),
        setLoading,
        setError,
        setInfo: vi.fn(),
        getCachedResults: () => null,
        setCachedResults: vi.fn(),
        processBatch: vi.fn(),
        addResultToBatch: vi.fn(),
        cleanupBatches: vi.fn(),
      })
    );

    await act(async () => {
      result.current.fetchDataJackett("eof-test");
    });

    await waitFor(() =>
      expect(setError).toHaveBeenCalledWith(
        expect.stringContaining("interrupted")
      )
    );
    expect(result.current.indexerStatuses["done-idx"]?.status).toBe("complete");
    expect(result.current.indexerStatuses["slow-idx"]?.status).toBe("failed");

    await act(async () => {
      result.current.fetchDataJackett("network-test");
    });

    await waitFor(() => expect(setError).toHaveBeenCalledWith("Network down"));
    expect(result.current.indexerStatuses["done-idx"]?.status).toBe("failed");
    expect(result.current.indexerStatuses["slow-idx"]?.status).toBe("failed");

    errSpy.mockRestore();
  });

  it("reconciles pending indexers to failed and routes SSETimeoutError to setError", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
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

    const setError = vi.fn();
    const setInfo = vi.fn();
    const setLoading = vi.fn();

    const { result } = renderHook(() =>
      useSearch({
        indexerSelection: { searchMode: "all", selectedIndexers: [] },
        indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
        setResults: vi.fn(),
        setLoading,
        setError,
        setInfo,
        getCachedResults: () => null,
        setCachedResults: vi.fn(),
        processBatch: vi.fn(),
        addResultToBatch: vi.fn(),
        cleanupBatches: vi.fn(),
        inactivityTimeoutMs: 5_000,
      })
    );

    act(() => {
      result.current.fetchDataJackett("slow-query");
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_100);
    });

    expect(setLoading).toHaveBeenLastCalledWith(false);
    expect(setError).toHaveBeenCalledWith(expect.stringContaining("timed out"));
    expect(result.current.indexerStatuses["1337x"]?.status).toBe("failed");
    expect(result.current.indexerStatuses["1337x"]?.error).toContain(
      "timed out"
    );

    vi.useRealTimers();
  });

  it("reconciles pending indexers to cancelled on cancelSearch without overwriting completed indexers", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");

    const encoder = new TextEncoder();
    let controllerRef: ReadableStreamDefaultController<Uint8Array> | null =
      null;
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        controllerRef = c;
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(stream, {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        })
      )
    );

    const setLoading = vi.fn();
    const setInfo = vi.fn();

    const { result } = renderHook(() =>
      useSearch({
        indexerSelection: { searchMode: "all", selectedIndexers: [] },
        indexers: [
          { id: "fast-idx", site_link: "https://fast.example" },
          { id: "slow-idx", site_link: "https://slow.example" },
        ],
        setResults: vi.fn(),
        setLoading,
        setError: vi.fn(),
        setInfo,
        getCachedResults: () => null,
        setCachedResults: vi.fn(),
        processBatch: vi.fn(),
        addResultToBatch: vi.fn(),
        cleanupBatches: vi.fn(),
      })
    );

    act(() => {
      result.current.fetchDataJackett("cancel-me");
    });

    await waitFor(() => expect(controllerRef).not.toBeNull());
    act(() => {
      controllerRef!.enqueue(
        encoder.encode(
          'data: {"Title":"Fast","Link":"magnet:?xt=1","InfoHash":"h1","Seeders":10,"Leechers":1,"Size":100,"IndexerId":"fast-idx","Year":2024,"Details":"https://e.com"}\n\n' +
            "event: indexer_complete\ndata: fast-idx\n\n"
        )
      );
    });

    await waitFor(() =>
      expect(result.current.indexerStatuses["fast-idx"]?.status).toBe(
        "complete"
      )
    );

    act(() => {
      result.current.cancelSearch();
    });

    expect(setLoading).toHaveBeenLastCalledWith(false);
    expect(setInfo).toHaveBeenLastCalledWith("Search cancelled by user");
    expect(result.current.indexerStatuses["fast-idx"]?.status).toBe("complete");
    expect(result.current.indexerStatuses["slow-idx"]?.status).toBe(
      "cancelled"
    );
  });

  it("scopes search_complete pending reconciliation to retried failedIds during retryFailedIndexers", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");

    const encoder = new TextEncoder();
    let firstStreamController: ReadableStreamDefaultController<Uint8Array> | null =
      null;
    const firstStream = new ReadableStream<Uint8Array>({
      start(c) {
        firstStreamController = c;
      },
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(firstStream, {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        })
      )
      .mockResolvedValueOnce(
        sseResponse(
          'event: search_complete\ndata: {"completed":["bad-idx"],"failed":[]}\n\n'
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const setLoading = vi.fn();
    const { result } = renderHook(() =>
      useSearch({
        indexerSelection: { searchMode: "all", selectedIndexers: [] },
        indexers: [
          { id: "active-idx", site_link: "https://active.example" },
          { id: "bad-idx", site_link: "https://bad.example" },
        ],
        setResults: vi.fn(),
        setLoading,
        setError: vi.fn(),
        setInfo: vi.fn(),
        getCachedResults: () => null,
        setCachedResults: vi.fn(),
        processBatch: vi.fn(),
        addResultToBatch: vi.fn(),
        cleanupBatches: vi.fn(),
      })
    );

    act(() => {
      result.current.fetchDataJackett("ubuntu");
    });

    await waitFor(() => expect(firstStreamController).not.toBeNull());
    act(() => {
      firstStreamController!.enqueue(
        encoder.encode("event: indexer_error\ndata: bad-idx: timeout\n\n")
      );
    });

    await waitFor(() =>
      expect(result.current.indexerStatuses["bad-idx"]?.status).toBe("failed")
    );
    expect(result.current.indexerStatuses["active-idx"]?.status).toBe(
      "pending"
    );

    await act(async () => {
      result.current.retryFailedIndexers("ubuntu", ["bad-idx"]);
    });

    await waitFor(() => expect(setLoading).toHaveBeenLastCalledWith(false));
    expect(result.current.indexerStatuses["bad-idx"]?.status).toBe("empty");
    // Unrelated pending indexer must NOT be flipped to empty
    expect(result.current.indexerStatuses["active-idx"]?.status).toBe(
      "pending"
    );
  });

  it("prevents hyphenated all-mode vs selected-mode cache key collisions and invalidates prior streams on cache hit", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");

    const encoder = new TextEncoder();
    let slowController: ReadableStreamDefaultController<Uint8Array> | null =
      null;
    const slowStream = new ReadableStream<Uint8Array>({
      start(c) {
        slowController = c;
      },
    });

    const fetchMock = vi
      .fn()
      // 1. "foo-bar" in all mode
      .mockResolvedValueOnce(
        sseResponse(
          'data: {"Title":"All Mode Result","Link":"magnet:?xt=1","InfoHash":"h1","Seeders":10,"Leechers":1,"Size":100,"IndexerId":"1337x","Year":2024,"Details":"https://e.com"}\n\n' +
            'event: search_complete\ndata: {"completed":["1337x"],"failed":[]}\n\n'
        )
      )
      // 2. "foo" in selected mode with ["bar"] (must NOT collide with "foo-bar"!)
      .mockResolvedValueOnce(
        sseResponse(
          'data: {"Title":"Selected Mode Result","Link":"magnet:?xt=2","InfoHash":"h2","Seeders":20,"Leechers":2,"Size":200,"IndexerId":"bar","Year":2024,"Details":"https://e.com"}\n\n' +
            'event: search_complete\ndata: {"completed":["bar"],"failed":[]}\n\n'
        )
      )
      // 3. Slow stream for "other" that gets aborted by a cache hit on "foo"
      .mockResolvedValueOnce(
        new Response(slowStream, {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        })
      );
    vi.stubGlobal("fetch", fetchMock);

    const setResults = vi.fn();
    const setLoading = vi.fn();
    const addResultToBatch = vi.fn();

    const { result, rerender } = renderHook(
      ({ selection }: { selection: IndexerSelectionState }) => {
        const cache = useSearchCache();
        return useSearch({
          indexerSelection: selection,
          setResults,
          setLoading,
          setError: vi.fn(),
          setInfo: vi.fn(),
          getCachedResults: cache.getCachedResults,
          setCachedResults: cache.setCachedResults,
          processBatch: vi.fn(),
          addResultToBatch,
          cleanupBatches: vi.fn(),
        });
      },
      {
        initialProps: {
          selection: {
            searchMode: "all",
            selectedIndexers: [],
          } as IndexerSelectionState,
        },
      }
    );

    await act(async () => {
      result.current.fetchDataJackett("foo-bar");
    });
    await waitFor(() => expect(setLoading).toHaveBeenLastCalledWith(false));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Switch to selected mode with ["bar"] and search "foo"
    rerender({
      selection: { searchMode: "selected", selectedIndexers: ["bar"] },
    });

    await act(async () => {
      result.current.fetchDataJackett("foo");
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(setLoading).toHaveBeenLastCalledWith(false));

    // Start a slow search, then immediately hit cache for "foo"
    act(() => {
      result.current.fetchDataJackett("other");
    });
    await waitFor(() => expect(slowController).not.toBeNull());

    const batchCountBeforeCacheHit = addResultToBatch.mock.calls.length;
    act(() => {
      result.current.fetchDataJackett("foo");
    });

    // Late frame from aborted slow stream must be ignored because searchIdRef incremented
    act(() => {
      slowController!.enqueue(
        encoder.encode(
          'data: {"Title":"Stale Frame","Link":"magnet:?xt=9","InfoHash":"h9","Seeders":1,"Leechers":0,"Size":10,"IndexerId":"bar","Year":2024,"Details":"https://e.com"}\n\n'
        )
      );
      slowController!.close();
    });

    expect(addResultToBatch.mock.calls.length).toBe(batchCountBeforeCacheHit);
  });

  it("forwards categories query parameter, isolates cache keys by categories, and sends force=true on retryFailedIndexers", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse(
          'data: {"Title":"Movie Result","Link":"magnet:?xt=1","InfoHash":"h1","Seeders":10,"Leechers":1,"Size":100,"IndexerId":"1337x","Year":2024,"Details":"https://e.com"}\n\n' +
            'event: search_complete\ndata: {"completed":["1337x"],"failed":[]}\n\n'
        )
      )
      .mockResolvedValueOnce(
        sseResponse(
          'data: {"Title":"TV Result","Link":"magnet:?xt=2","InfoHash":"h2","Seeders":20,"Leechers":2,"Size":200,"IndexerId":"1337x","Year":2024,"Details":"https://e.com"}\n\n' +
            'event: search_complete\ndata: {"completed":["1337x"],"failed":[]}\n\n'
        )
      )
      .mockResolvedValueOnce(
        sseResponse(
          'event: search_complete\ndata: {"completed":["1337x"],"failed":[]}\n\n'
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const setLoading = vi.fn();
    const { result } = renderHook(() => {
      const cache = useSearchCache();
      return useSearch({
        indexerSelection: { searchMode: "all", selectedIndexers: [] },
        setResults: vi.fn(),
        setLoading,
        setError: vi.fn(),
        setInfo: vi.fn(),
        getCachedResults: cache.getCachedResults,
        setCachedResults: cache.setCachedResults,
        processBatch: vi.fn(),
        addResultToBatch: vi.fn(),
        cleanupBatches: vi.fn(),
      });
    });

    await act(async () => {
      result.current.fetchDataJackett("dune", { categories: [2000] });
    });
    await waitFor(() => expect(setLoading).toHaveBeenLastCalledWith(false));
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://api.example.com/search?query=dune&categories=2000&include_mirrors=true"
    );

    // Different category must miss cache and call backend with categories=5000
    await act(async () => {
      result.current.fetchDataJackett("dune", { categories: [5000] });
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "https://api.example.com/search?query=dune&categories=5000&include_mirrors=true"
    );

    // retryFailedIndexers sends force=true and forwards categories
    await act(async () => {
      result.current.retryFailedIndexers("dune", ["1337x"], {
        categories: [2000],
      });
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    expect(fetchMock.mock.calls[2]?.[0]).toBe(
      "https://api.example.com/search/1337x?query=dune&categories=2000&force=true"
    );
  });

  it("avoids per-result indexerStatuses re-renders for pre-initialized indexers until lifecycle events", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");

    const encoder = new TextEncoder();
    let streamController: ReadableStreamDefaultController<Uint8Array> | null =
      null;
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        streamController = c;
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(stream, {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        })
      )
    );

    let renderCount = 0;
    const setLoading = vi.fn();
    const { result } = renderHook(() => {
      renderCount++;
      return useSearch({
        indexerSelection: { searchMode: "all", selectedIndexers: [] },
        indexers: [
          { id: "idx-a", site_link: "https://a.example" },
          { id: "idx-b", site_link: "https://b.example" },
        ],
        setResults: vi.fn(),
        setLoading,
        setError: vi.fn(),
        setInfo: vi.fn(),
        getCachedResults: () => null,
        setCachedResults: vi.fn(),
        processBatch: vi.fn(),
        addResultToBatch: vi.fn(),
        cleanupBatches: vi.fn(),
      });
    });

    act(() => {
      result.current.fetchDataJackett("linux");
    });
    await waitFor(() => expect(streamController).not.toBeNull());

    const rendersBeforeResults = renderCount;
    const statusesBeforeResults = result.current.indexerStatuses;

    // Stream 120 result frames across pre-initialized indexers
    const frames = Array.from({ length: 120 }, (_, i) => {
      const idx = i % 2 === 0 ? "idx-a" : "idx-b";
      return `data: {"Title":"Item ${i}","Link":"magnet:?xt=${i}","InfoHash":"h${i}","Seeders":10,"Leechers":1,"Size":100,"IndexerId":"${idx}","Year":2024,"Details":"https://e.com"}\n\n`;
    }).join("");

    await act(async () => {
      streamController!.enqueue(encoder.encode(frames));
      await Promise.resolve();
    });

    // Zero additional re-renders triggered by the 120 result frames
    expect(renderCount).toBe(rendersBeforeResults);
    expect(result.current.indexerStatuses).toBe(statusesBeforeResults);

    // Lifecycle completion flushes accurate counts
    await act(async () => {
      streamController!.enqueue(
        encoder.encode(
          "event: indexer_complete\ndata: idx-a\n\n" +
            'event: search_complete\ndata: {"completed":["idx-a","idx-b"],"failed":[]}\n\n'
        )
      );
      streamController!.close();
    });

    await waitFor(() => expect(setLoading).toHaveBeenLastCalledWith(false));
    expect(result.current.indexerStatuses["idx-a"]).toMatchObject({
      status: "complete",
      resultCount: 60,
    });
    expect(result.current.indexerStatuses["idx-b"]).toMatchObject({
      status: "complete",
      resultCount: 60,
    });
  });

  it("handles single-indexer search_complete failure cleanly under StrictMode", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          sseResponse(
            'event: search_complete\ndata: {"indexer":"1337x","status":"failed","error":"Upstream timeout"}\n\n'
          )
        )
    );

    const setInfo = vi.fn();
    const setCachedResults = vi.fn();
    const setLoading = vi.fn();

    const { result } = renderHook(
      () =>
        useSearch({
          indexerSelection: {
            searchMode: "selected",
            selectedIndexers: ["1337x"],
          },
          indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
          setResults: vi.fn(),
          setLoading,
          setError: vi.fn(),
          setInfo,
          getCachedResults: () => null,
          setCachedResults,
          processBatch: vi.fn(),
          addResultToBatch: vi.fn(),
          cleanupBatches: vi.fn(),
        }),
      { wrapper: StrictMode }
    );

    await act(async () => {
      result.current.fetchDataJackett("ubuntu");
    });

    await waitFor(() => expect(setLoading).toHaveBeenLastCalledWith(false));
    expect(result.current.indexerStatuses["1337x"]?.status).toBe("failed");
    expect(setCachedResults).not.toHaveBeenCalled();
    expect(setInfo).toHaveBeenCalledWith(expect.stringContaining("1337x"));
  });

  it("reuses grouped snapshot from getGroupedResults at search_complete without calling mergeGroupedResults", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    const mergeSpy = vi.spyOn(mirrorGrouping, "mergeGroupedResults");

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          sseResponse(
            'data: {"Title":"Ubuntu 24.04","Link":"magnet:?xt=1","InfoHash":"h1","Seeders":100,"Leechers":5,"Size":1000,"IndexerId":"tracker-a","Year":2024,"Details":"https://e.com/a"}\n\n' +
              'data: {"Title":"Ubuntu 24.04","Link":"magnet:?xt=2","InfoHash":"h1","Seeders":200,"Leechers":10,"Size":1000,"IndexerId":"tracker-b","Year":2024,"Details":"https://e.com/b"}\n\n' +
              'event: search_complete\ndata: {"completed":["tracker-a","tracker-b"],"failed":[],"results_count":2}\n\n'
          )
        )
    );

    const grouper = mirrorGrouping.createIncrementalMirrorGrouper();
    const pending: JackettSearchResult[] = [];
    const setResults = vi.fn();
    const setCachedResults = vi.fn();
    const setLoading = vi.fn();

    const { result } = renderHook(() =>
      useSearch({
        indexerSelection: { searchMode: "all", selectedIndexers: [] },
        setResults,
        setLoading,
        setError: vi.fn(),
        setInfo: vi.fn(),
        getCachedResults: () => null,
        setCachedResults,
        addResultToBatch: (item) => {
          pending.push(item);
        },
        processBatch: () => {
          if (pending.length > 0) {
            grouper.addBatch(pending.splice(0, pending.length));
          }
        },
        cleanupBatches: (options) => {
          pending.length = 0;
          if (!options?.preserveGrouped) {
            grouper.reset();
          }
        },
        getGroupedResults: () => grouper.getSnapshot(),
      })
    );

    await act(async () => {
      result.current.fetchDataJackett("ubuntu");
    });

    await waitFor(() => expect(setLoading).toHaveBeenLastCalledWith(false));

    expect(mergeSpy).not.toHaveBeenCalled();
    expect(setCachedResults).toHaveBeenCalledTimes(1);
    const cachedSnapshot = setCachedResults.mock
      .calls[0]?.[1] as JackettSearchResult[];
    expect(cachedSnapshot).toBe(grouper.getSnapshot());
    expect(cachedSnapshot).toHaveLength(1);
    expect(cachedSnapshot[0]?.mirrors).toHaveLength(2);
    expect(cachedSnapshot[0]?.IndexerId).toBe("tracker-b");
  });
});
