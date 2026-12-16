import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { IndexerSelectionState } from "@/types/indexer";
import type { JackettSearchResult } from "@/types/search";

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
      "https://api.example.com/search/multiple?query=ubuntu"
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
});
