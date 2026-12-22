import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { TorrentInspectResponse } from "@/lib/torrentInspectApi";

import { useTorrentFileSelection } from "./useTorrentFileSelection";

const SAMPLE_DATA: TorrentInspectResponse = {
  source: "torrent",
  name: "Release",
  info_hash: "abc",
  total_size: 300,
  total_files: 2,
  files: [
    { index: 0, path: "movie.mkv", size: 200 },
    { index: 1, path: "readme.exe", size: 100 },
  ],
  extensions: [
    { extension: ".mkv", count: 1, size: 200 },
    { extension: ".exe", count: 1, size: 100 },
  ],
  suspicious_files: ["readme.exe"],
  truncated: false,
  is_private: false,
  comment: null,
  creation_date: null,
  piece_length: null,
  piece_count: null,
  trackers: [],
};

describe("useTorrentFileSelection", () => {
  it("computes selection stats, filters files, and skips suspicious files", () => {
    const onChange = vi.fn();
    const { result } = renderHook(() =>
      useTorrentFileSelection({
        data: SAMPLE_DATA,
        deferredFileFilter: "movie",
        selectedExt: null,
        canSelectFiles: true,
        unwantedFileIndices: new Set<number>(),
        onChangeUnwantedFileIndices: onChange,
      })
    );

    expect(result.current.selectionEnabled).toBe(true);
    expect(result.current.filteredFiles).toHaveLength(1);
    expect(result.current.selectionStats).toEqual({
      selectedCount: 2,
      selectedBytes: 300,
    });
    expect(result.current.suspiciousIndices).toEqual([1]);

    act(() => {
      result.current.handleSkipSuspicious();
    });
    expect(onChange).toHaveBeenCalledWith(new Set([1]));

    act(() => {
      result.current.handleDeselectMatching();
    });
    expect(onChange).toHaveBeenCalledWith(new Set([0]));

    act(() => {
      result.current.handleSelectAll();
    });
    expect(onChange).toHaveBeenCalledWith(new Set());
  });
});
