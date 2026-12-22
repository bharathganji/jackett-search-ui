import { useCallback, useState } from "react";

import type { CopiedAction } from "@/components/results/ResultsTableRow";
import { useLocalStorage } from "@/hooks/usePersistentState";
import type { JackettSearchResult } from "@/types/search";

interface UseResultsTableOverlayStateOptions {
  onCopy: (type: "magnet" | "source" | "infohash", content: string) => void;
  schedule: (key: string, fn: () => void, delayMs: number) => void;
}

export function useResultsTableOverlayState({
  onCopy,
  schedule,
}: UseResultsTableOverlayStateOptions) {
  const [singleKeyShortcutsEnabled, setSingleKeyShortcutsEnabled] =
    useLocalStorage<boolean>("jackett-single-key-shortcuts-enabled", true);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [inspectedResult, setInspectedResult] =
    useState<JackettSearchResult | null>(null);
  const [drawerRestoreEl, setDrawerRestoreEl] = useState<HTMLElement | null>(
    null
  );
  const [shortcutsRestoreEl, setShortcutsRestoreEl] =
    useState<HTMLElement | null>(null);
  const [copiedAction, setCopiedAction] = useState<CopiedAction | null>(null);

  const handleRowCopy = useCallback(
    (type: "magnet" | "source", content: string, id: string) => {
      onCopy(type, content);
      setCopiedAction({ id, type });
      schedule("rowCopy", () => setCopiedAction(null), 1400);
    },
    [onCopy, schedule]
  );

  const handleOpenShortcuts = useCallback((el: HTMLElement | null) => {
    setShortcutsRestoreEl(el);
    setShowShortcutsModal(true);
  }, []);

  const handleInspectDetails = useCallback(
    (r: JackettSearchResult, el: HTMLElement | null) => {
      setDrawerRestoreEl(el);
      setInspectedResult(r);
    },
    []
  );

  const handleCloseDetails = useCallback(() => setInspectedResult(null), []);
  const handleOpenCompare = useCallback(() => setShowCompareModal(true), []);
  const handleCloseCompare = useCallback(() => setShowCompareModal(false), []);
  const handleCloseShortcuts = useCallback(
    () => setShowShortcutsModal(false),
    []
  );

  return {
    singleKeyShortcutsEnabled,
    setSingleKeyShortcutsEnabled,
    showShortcutsModal,
    setShowShortcutsModal,
    showCompareModal,
    setShowCompareModal,
    inspectedResult,
    setInspectedResult,
    drawerRestoreEl,
    shortcutsRestoreEl,
    copiedAction,
    handleRowCopy,
    handleOpenShortcuts,
    handleInspectDetails,
    handleCloseDetails,
    handleOpenCompare,
    handleCloseCompare,
    handleCloseShortcuts,
  };
}
