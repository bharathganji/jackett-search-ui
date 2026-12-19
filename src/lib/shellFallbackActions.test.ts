import { describe, expect, it, vi } from "vitest";

import {
  bulkCopyMagnetsFallback,
  copySingleFallback,
  exportMagnetsTxtFallback,
} from "./shellFallbackActions";

vi.mock("@/lib/toast", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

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
    bulkCopyMagnetsFallback([]);
    exportMagnetsTxtFallback([]);
    const { toast } = await import("@/lib/toast");
    await vi.waitFor(() => {
      expect(toast.error).toHaveBeenCalledTimes(2);
    });
  });
});
