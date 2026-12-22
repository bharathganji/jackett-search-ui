import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { parseTagInput, useQueueOrganizeForm } from "./useQueueOrganizeForm";

describe("useQueueOrganizeForm", () => {
  it("deduplicates and trims tag lists", () => {
    expect(parseTagInput(" movies, 4k, movies ,  ")).toEqual(["movies", "4k"]);
  });

  it("closes without calling onUpdateMetadata when no fields changed", async () => {
    const onUpdateMetadata = vi.fn(async () => true);
    const onClose = vi.fn();
    const { result } = renderHook(() =>
      useQueueOrganizeForm({
        hashes: ["abc"],
        disabled: false,
        onUpdateMetadata,
        onClose,
      })
    );

    await act(async () => {
      await result.current.handleApply({
        preventDefault: vi.fn(),
      } as unknown as React.FormEvent);
    });

    expect(onUpdateMetadata).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("submits save_path updates and closes on success", async () => {
    const onUpdateMetadata = vi.fn(async () => true);
    const onClose = vi.fn();
    const { result } = renderHook(() =>
      useQueueOrganizeForm({
        hashes: ["abc"],
        disabled: false,
        onUpdateMetadata,
        onClose,
      })
    );

    act(() => {
      result.current.setSavePath("/downloads/tv");
      result.current.setSavePathTouched(true);
    });

    await act(async () => {
      await result.current.handleApply({
        preventDefault: vi.fn(),
      } as unknown as React.FormEvent);
    });

    expect(onUpdateMetadata).toHaveBeenCalledWith({
      hashes: ["abc"],
      save_path: "/downloads/tv",
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
