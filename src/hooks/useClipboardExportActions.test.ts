import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { toast } from "@/lib/toast";
import type { JackettSearchResult } from "@/types/search";

import { useClipboardExportActions } from "./useClipboardExportActions";

const sampleMagnetResult: JackettSearchResult = {
  Title: "Ubuntu 24.04",
  Link: "https://example.com/1.torrent",
  MagnetUri: "magnet:?xt=urn:btih:1111",
  InfoHash: "1111",
  Seeders: 50,
  Leechers: 5,
  Size: 1000,
  IndexerId: "1337x",
  Year: 2024,
  Details: "https://example.com/1",
};

const nonMagnetResult: JackettSearchResult = {
  ...sampleMagnetResult,
  Title: "No Magnet",
  MagnetUri: null,
  InfoHash: null,
};

describe("useClipboardExportActions", () => {
  const writeTextMock = vi.fn<() => Promise<void>>();

  beforeEach(() => {
    writeTextMock.mockReset();
    writeTextMock.mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("copies single magnet/infohash and reports toast feedback", async () => {
    const successSpy = vi.spyOn(toast, "success");
    const { result } = renderHook(() => useClipboardExportActions());

    await act(async () => {
      result.current.handleCopy("infohash", "ABCD");
      await Promise.resolve();
    });

    expect(writeTextMock).toHaveBeenCalledWith("ABCD");
    expect(successSpy).toHaveBeenCalledWith("Copied InfoHash to clipboard");
  });

  it("copies bulk magnets and skips non-magnet items", async () => {
    const successSpy = vi.spyOn(toast, "success");
    const errorSpy = vi.spyOn(toast, "error");
    const { result } = renderHook(() => useClipboardExportActions());

    await act(async () => {
      result.current.handleBulkCopyMagnets([nonMagnetResult]);
    });
    expect(errorSpy).toHaveBeenCalledWith(
      "No magnet links available in selected items"
    );

    await act(async () => {
      result.current.handleBulkCopyMagnets([
        sampleMagnetResult,
        nonMagnetResult,
      ]);
      await Promise.resolve();
    });
    expect(writeTextMock).toHaveBeenCalledWith("magnet:?xt=urn:btih:1111");
    expect(successSpy).toHaveBeenCalledWith(
      "Copied 1 magnet link (1 non-magnet item skipped)"
    );
  });

  it("exports magnets to a .txt download and revokes object URL", () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:mock-url");
    const revokeObjectUrlSpy = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {});
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    const successSpy = vi.spyOn(toast, "success");

    const { result } = renderHook(() => useClipboardExportActions());

    act(() => {
      result.current.handleExportMagnetsTxt([sampleMagnetResult], "test.txt");
    });

    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith("blob:mock-url");
    expect(successSpy).toHaveBeenCalledWith("Exported 1 magnet link");
  });

  it("copies the current window search link", async () => {
    const { result } = renderHook(() => useClipboardExportActions());
    let ok = false;
    await act(async () => {
      ok = await result.current.handleCopySearchLink();
    });
    expect(ok).toBe(true);
    expect(writeTextMock).toHaveBeenCalledWith(window.location.href);
  });
});
