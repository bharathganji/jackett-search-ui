import { type RefObject, useEffect, useRef, useState } from "react";

import type { TableVirtuosoHandle } from "react-virtuoso";

import { buildProxiedTorrentUrl } from "@/lib/api";
import {
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getResultKey,
  getRowId,
} from "@/lib/searchUtils";
import { getSafeUrl } from "@/lib/utils";
import type { JackettSearchResult } from "@/types/search";

function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

interface UseResultsKeyboardNavOptions {
  resultsCount: number;
  sortedResults: JackettSearchResult[];
  rowKeys: string[];
  searchQuery: string;
  isMobile: boolean;
  singleKeyShortcutsEnabled: boolean;
  isOverlayOpen: boolean;
  filterInputRef: RefObject<HTMLInputElement | null>;
  shortcutsBtnRef: RefObject<HTMLButtonElement | null>;
  tableVirtuosoRef: RefObject<TableVirtuosoHandle | null>;
  announcePolite: (message: string) => void;
  restoreFocus: (getTarget: () => HTMLElement | null) => void;
  onRowCopy: (type: "magnet" | "source", content: string, id: string) => void;
  onOpenShortcuts: (restoreEl: HTMLElement | null) => void;
  onInspectResult: (
    result: JackettSearchResult,
    restoreEl: HTMLElement | null
  ) => void;
  onToggleSave?: ((result: JackettSearchResult) => void) | undefined;
  onSendToClient?: ((result: JackettSearchResult) => void) | undefined;
  hasRemoteClient?: boolean | undefined;
  sendingKeys?: Set<string> | undefined;
}

export function useResultsKeyboardNav({
  resultsCount,
  sortedResults,
  rowKeys,
  searchQuery,
  isMobile,
  singleKeyShortcutsEnabled,
  isOverlayOpen,
  filterInputRef,
  shortcutsBtnRef,
  tableVirtuosoRef,
  announcePolite,
  restoreFocus,
  onRowCopy,
  onOpenShortcuts,
  onInspectResult,
  onToggleSave,
  onSendToClient,
  hasRemoteClient = Boolean(onSendToClient),
  sendingKeys,
}: UseResultsKeyboardNavOptions) {
  const [activeRowIndex, setActiveRowIndex] = useState<number | null>(null);
  const activeRowIndexRef = useRef<number | null>(activeRowIndex);
  activeRowIndexRef.current = activeRowIndex;

  // Reset active row when searchQuery changes
  useEffect(() => {
    setActiveRowIndex(null);
  }, [searchQuery]);

  // Keep activeRowIndex valid when sortedResults shrinks
  useEffect(() => {
    setActiveRowIndex((prev) => {
      if (prev === null) return null;
      if (sortedResults.length === 0) return null;
      if (prev >= sortedResults.length) return sortedResults.length - 1;
      return prev;
    });
  }, [sortedResults.length]);

  useEffect(() => {
    if (resultsCount === 0) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;

      // Escape inside fuzzy filter input blurs it
      if (
        e.key === "Escape" &&
        document.activeElement === filterInputRef.current
      ) {
        e.preventDefault();
        filterInputRef.current?.blur();
        return;
      }

      // Skip shortcuts when modals/drawers are open
      if (isOverlayOpen) return;

      // Ignore single-key shortcuts when typing in inputs/textareas/selects/contenteditable
      if (isEditableTarget(e.target)) return;

      // Ignore when Ctrl/Meta/Alt held
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // `?` opens shortcuts help modal (Shift+/ produces '?') — single-key gated
      if (e.key === "?") {
        if (!singleKeyShortcutsEnabled) return;
        e.preventDefault();
        onOpenShortcuts(
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : shortcutsBtnRef.current
        );
        return;
      }

      // Ignore other shifted keys
      if (e.shiftKey) return;

      if (e.key === "/") {
        if (!singleKeyShortcutsEnabled) return;
        e.preventDefault();
        filterInputRef.current?.focus();
        return;
      }

      if (e.key === "Escape") {
        if (activeRowIndexRef.current !== null) {
          e.preventDefault();
          activeRowIndexRef.current = null;
          setActiveRowIndex(null);
        }
        return;
      }

      if (sortedResults.length === 0) return;

      const moveActiveRow = (nextIndex: number) => {
        const clamped = Math.max(
          0,
          Math.min(nextIndex, sortedResults.length - 1)
        );
        activeRowIndexRef.current = clamped;
        setActiveRowIndex(clamped);
        if (!isMobile) {
          const virtuoso = tableVirtuosoRef.current;
          if (virtuoso?.scrollIntoView) {
            virtuoso.scrollIntoView({ index: clamped, behavior: "auto" });
          } else {
            virtuoso?.scrollToIndex({ index: clamped, behavior: "auto" });
          }
          restoreFocus(() =>
            document.querySelector<HTMLElement>(
              `tr[data-result-row-index="${clamped}"]`
            )
          );
        }
        const targetResult = sortedResults[clamped];
        if (targetResult) {
          announcePolite(
            `Row ${clamped + 1} of ${sortedResults.length}: ${targetResult.Title}`
          );
        }
      };

      if (
        e.key === "ArrowDown" ||
        (e.key === "j" && singleKeyShortcutsEnabled)
      ) {
        e.preventDefault();
        const currentIndex = activeRowIndexRef.current;
        moveActiveRow(currentIndex === null ? 0 : currentIndex + 1);
        return;
      }

      if (e.key === "ArrowUp" || (e.key === "k" && singleKeyShortcutsEnabled)) {
        e.preventDefault();
        const currentIndex = activeRowIndexRef.current;
        moveActiveRow(
          currentIndex === null ? sortedResults.length - 1 : currentIndex - 1
        );
        return;
      }

      if (e.key === "Home") {
        e.preventDefault();
        moveActiveRow(0);
        return;
      }

      if (e.key === "End") {
        e.preventDefault();
        moveActiveRow(sortedResults.length - 1);
        return;
      }

      const currentActiveRowIndex = activeRowIndexRef.current;
      if (currentActiveRowIndex === null) return;
      const activeResult = sortedResults[currentActiveRowIndex];
      if (!activeResult) return;

      // Primary action: c (single-key gated) or Enter (always enabled when non-button/link focused)
      if (
        (e.key === "c" && singleKeyShortcutsEnabled) ||
        (e.key === "Enter" &&
          !(
            document.activeElement instanceof HTMLButtonElement ||
            document.activeElement instanceof HTMLAnchorElement
          ))
      ) {
        e.preventDefault();
        const magnet = getPrimaryMagnetUri(activeResult);
        if (magnet) {
          onRowCopy(
            "magnet",
            magnet,
            rowKeys[currentActiveRowIndex] ?? getRowId(activeResult)
          );
        } else {
          const downloadUrl = getPrimaryDownloadLink(activeResult);
          if (downloadUrl) {
            const proxiedUrl = buildProxiedTorrentUrl(
              downloadUrl,
              activeResult.Title
            );
            window.open(proxiedUrl, "_blank", "noopener,noreferrer");
          }
        }
        return;
      }

      if (e.key === "o") {
        if (!singleKeyShortcutsEnabled) return;
        const safeDetails = getSafeUrl(activeResult.Details);
        if (safeDetails !== "#") {
          e.preventDefault();
          window.open(safeDetails, "_blank", "noopener,noreferrer");
        }
        return;
      }

      if (e.key === "d") {
        if (!singleKeyShortcutsEnabled) return;
        e.preventDefault();
        onInspectResult(
          activeResult,
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null
        );
        return;
      }

      if (e.key === "s" && onToggleSave) {
        if (!singleKeyShortcutsEnabled) return;
        e.preventDefault();
        onToggleSave(activeResult);
        return;
      }

      if (e.key === "q" && hasRemoteClient && onSendToClient) {
        if (!singleKeyShortcutsEnabled) return;
        const resultKey = getResultKey(activeResult);
        if (sendingKeys?.has(resultKey)) return;
        e.preventDefault();
        onSendToClient(activeResult);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [
    announcePolite,
    filterInputRef,
    hasRemoteClient,
    isMobile,
    isOverlayOpen,
    onInspectResult,
    onOpenShortcuts,
    onRowCopy,
    onSendToClient,
    onToggleSave,
    restoreFocus,
    resultsCount,
    rowKeys,
    sendingKeys,
    shortcutsBtnRef,
    singleKeyShortcutsEnabled,
    sortedResults,
    tableVirtuosoRef,
  ]);

  return { activeRowIndex, setActiveRowIndex };
}
