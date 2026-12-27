import { describe, expect, it, vi } from "vitest";

import { toast } from "@/lib/toast";
import type { JackettSearchResult } from "@/types/search";

import {
  applyShellBackupImport,
  bulkCopyMagnetsFallback,
  copySingleFallback,
  exportMagnetsTxtFallback,
} from "./shellFallbackActions";

describe("shellFallbackActions", () => {
  it("copies a single value via navigator.clipboard", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    copySingleFallback("magnet", "magnet:?xt=urn:btih:abc");
    await Promise.resolve();
    expect(writeText).toHaveBeenCalledWith("magnet:?xt=urn:btih:abc");
  });

  it("handles bulk copy and export with empty magnet lists gracefully", async () => {
    const errorSpy = vi.spyOn(toast, "error").mockImplementation(() => 1);
    bulkCopyMagnetsFallback([]);
    exportMagnetsTxtFallback([]);
    await vi.waitFor(() => {
      expect(errorSpy).toHaveBeenCalledTimes(2);
    });
  });

  it("bulk copies and exports magnets when items contain magnet URIs", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:mock-url");
    const revokeObjectURL = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {});

    const item = {
      Title: "Dune.2021.1080p",
      MagnetUri: "magnet:?xt=urn:btih:0123456789abcdef0123456789abcdef01234567",
      Tracker: "Demo",
    } as unknown as JackettSearchResult;

    bulkCopyMagnetsFallback([item]);
    exportMagnetsTxtFallback([item], "demo.txt");

    await vi.waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        "magnet:?xt=urn:btih:0123456789abcdef0123456789abcdef01234567"
      );
      expect(createObjectURL).toHaveBeenCalled();
      expect(anchorClickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
    });
  });

  it("imports backup payload and notifies info", async () => {
    const notifyInfo = vi.fn();
    applyShellBackupImport(
      {
        version: 1,
        exportedAt: "2026-01-01T00:00:00Z",
        indexerProfiles: [],
        savedSearches: [],
        savedTorrents: [],
        qualityPreset: "balanced",
      },
      "merge",
      {
        importProfiles: vi.fn().mockReturnValue(0),
        importSavedSearches: vi.fn().mockReturnValue(0),
        setQualityPreset: vi.fn(),
        notifyInfo,
      }
    );

    await vi.waitFor(() => {
      expect(notifyInfo).toHaveBeenCalled();
    });
  });
});
