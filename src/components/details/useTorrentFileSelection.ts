import { useCallback, useMemo, useRef } from "react";

import {
  type FileTreeNode,
  type TorrentInspectResponse,
  collectDescendantFileIndices,
  getFileExtension,
  isSuspiciousFilePath,
} from "@/lib/torrentInspectApi";

interface UseTorrentFileSelectionOptions {
  data: TorrentInspectResponse | null;
  deferredFileFilter: string;
  selectedExt: string | null;
  canSelectFiles: boolean;
  unwantedFileIndices: ReadonlySet<number>;
  onChangeUnwantedFileIndices?: ((next: Set<number>) => void) | undefined;
}

export function useTorrentFileSelection({
  data,
  deferredFileFilter,
  selectedExt,
  canSelectFiles,
  unwantedFileIndices,
  onChangeUnwantedFileIndices,
}: UseTorrentFileSelectionOptions) {
  const indexedFiles = useMemo(() => {
    if (!data || data.source !== "torrent") return [];
    return data.files.map((file, idx) => ({
      ...file,
      index:
        typeof file.index === "number" &&
        Number.isInteger(file.index) &&
        file.index >= 0
          ? file.index
          : idx,
    }));
  }, [data]);

  const filteredFiles = useMemo(() => {
    const needle = deferredFileFilter.trim().toLowerCase();
    return indexedFiles.filter(
      (file) =>
        (!needle || file.path.toLowerCase().includes(needle)) &&
        (selectedExt === null || getFileExtension(file.path) === selectedExt)
    );
  }, [indexedFiles, deferredFileFilter, selectedExt]);

  const selectionEnabled = Boolean(
    canSelectFiles &&
    data &&
    data.source === "torrent" &&
    !data.truncated &&
    indexedFiles.length > 0 &&
    onChangeUnwantedFileIndices
  );

  const suspiciousIndices = useMemo(() => {
    if (!data || data.source !== "torrent") return [];
    const suspiciousSet = new Set(data.suspicious_files);
    return indexedFiles
      .filter((file) => isSuspiciousFilePath(file.path, suspiciousSet))
      .map((file) => file.index);
  }, [data, indexedFiles]);

  const selectionStats = useMemo(() => {
    let selectedCount = 0;
    let selectedBytes = 0;
    for (const file of indexedFiles) {
      if (!unwantedFileIndices.has(file.index)) {
        selectedCount += 1;
        selectedBytes += file.size;
      }
    }
    return { selectedCount, selectedBytes };
  }, [indexedFiles, unwantedFileIndices]);

  const allSuspiciousSkipped =
    suspiciousIndices.length > 0 &&
    suspiciousIndices.every((idx) => unwantedFileIndices.has(idx));

  const unwantedFileIndicesRef = useRef(unwantedFileIndices);
  unwantedFileIndicesRef.current = unwantedFileIndices;

  const handleToggleSelection = useCallback(
    (node: FileTreeNode) => {
      if (!onChangeUnwantedFileIndices) return;
      const indices =
        node.descendantFileIndices ?? collectDescendantFileIndices(node);
      if (indices.length === 0) return;
      const current = unwantedFileIndicesRef.current;
      const allSelected = indices.every((idx) => !current.has(idx));
      const next = new Set(current);
      for (const idx of indices) {
        if (allSelected) next.add(idx);
        else next.delete(idx);
      }
      onChangeUnwantedFileIndices(next);
    },
    [onChangeUnwantedFileIndices]
  );

  const handleSelectAll = useCallback(
    () => onChangeUnwantedFileIndices?.(new Set()),
    [onChangeUnwantedFileIndices]
  );

  const handleSelectMatching = useCallback(() => {
    if (!onChangeUnwantedFileIndices) return;
    const next = new Set(unwantedFileIndicesRef.current);
    for (const file of filteredFiles) next.delete(file.index);
    onChangeUnwantedFileIndices(next);
  }, [filteredFiles, onChangeUnwantedFileIndices]);

  const handleDeselectMatching = useCallback(() => {
    if (!onChangeUnwantedFileIndices) return;
    const next = new Set(unwantedFileIndicesRef.current);
    for (const file of filteredFiles) next.add(file.index);
    onChangeUnwantedFileIndices(next);
  }, [filteredFiles, onChangeUnwantedFileIndices]);

  const handleSkipSuspicious = useCallback(() => {
    if (!onChangeUnwantedFileIndices) return;
    const next = new Set(unwantedFileIndicesRef.current);
    for (const idx of suspiciousIndices) next.add(idx);
    onChangeUnwantedFileIndices(next);
  }, [onChangeUnwantedFileIndices, suspiciousIndices]);

  return {
    indexedFiles,
    filteredFiles,
    selectionEnabled,
    suspiciousIndices,
    selectionStats,
    allSuspiciousSkipped,
    handleToggleSelection,
    handleSelectAll,
    handleSelectMatching,
    handleDeselectMatching,
    handleSkipSuspicious,
  };
}
