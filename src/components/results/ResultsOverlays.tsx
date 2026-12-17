import { Suspense, lazy } from "react";

import { getResultKey } from "@/lib/searchUtils";
import type { JackettSearchResult } from "@/types/search";

const CompareTorrentsModal = lazy(() =>
  import("../CompareTorrentsModal").then((m) => ({
    default: m.CompareTorrentsModal,
  }))
);

const KeyboardShortcutsModal = lazy(() =>
  import("../KeyboardShortcutsModal").then((m) => ({
    default: m.KeyboardShortcutsModal,
  }))
);

const TorrentDetailsDrawer = lazy(() =>
  import("../TorrentDetailsDrawer").then((m) => ({
    default: m.TorrentDetailsDrawer,
  }))
);

interface ResultsOverlaysProps {
  inspectedResult: JackettSearchResult | null;
  onCloseDetails: () => void;
  drawerRestoreEl: HTMLElement | null;
  showCompareModal: boolean;
  onCloseCompare: () => void;
  selectedVisibleResults: JackettSearchResult[];
  compareRestoreEl: HTMLElement | null;
  showShortcutsModal: boolean;
  onCloseShortcuts: () => void;
  shortcutsRestoreEl: HTMLElement | null;
  singleKeyShortcutsEnabled: boolean;
  onToggleSingleKeyShortcuts: () => void;
  onCopy: (type: "magnet" | "source" | "infohash", content: string) => void;
  savedKeys?: Set<string> | undefined;
  onToggleSave?: ((result: JackettSearchResult) => void) | undefined;
  onSendToClient?: ((result: JackettSearchResult) => void) | undefined;
  activeClientName?: string | undefined;
  sendingKeys?: Set<string> | undefined;
  sentKeys?: Set<string> | undefined;
}

export function ResultsOverlays({
  inspectedResult,
  onCloseDetails,
  drawerRestoreEl,
  showCompareModal,
  onCloseCompare,
  selectedVisibleResults,
  compareRestoreEl,
  showShortcutsModal,
  onCloseShortcuts,
  shortcutsRestoreEl,
  singleKeyShortcutsEnabled,
  onToggleSingleKeyShortcuts,
  onCopy,
  savedKeys,
  onToggleSave,
  onSendToClient,
  activeClientName,
  sendingKeys,
  sentKeys,
}: ResultsOverlaysProps) {
  return (
    <>
      {inspectedResult && (
        <Suspense fallback={null}>
          <TorrentDetailsDrawer
            result={inspectedResult}
            onClose={onCloseDetails}
            onCopy={onCopy}
            isSaved={savedKeys?.has(getResultKey(inspectedResult)) ?? false}
            onToggleSave={(res) => onToggleSave?.(res)}
            onSendToClient={onSendToClient}
            activeClientName={activeClientName}
            sendingKeys={sendingKeys}
            sentKeys={sentKeys}
            restoreFocusTo={drawerRestoreEl}
          />
        </Suspense>
      )}

      {showCompareModal && (
        <Suspense fallback={null}>
          <CompareTorrentsModal
            open={showCompareModal}
            items={selectedVisibleResults}
            onClose={onCloseCompare}
            onCopy={onCopy}
            onSendToClient={onSendToClient}
            activeClientName={activeClientName}
            restoreFocusTo={compareRestoreEl}
          />
        </Suspense>
      )}

      {showShortcutsModal && (
        <Suspense fallback={null}>
          <KeyboardShortcutsModal
            open={showShortcutsModal}
            onClose={onCloseShortcuts}
            restoreFocusTo={shortcutsRestoreEl}
            singleKeyShortcutsEnabled={singleKeyShortcutsEnabled}
            onToggleSingleKeyShortcuts={onToggleSingleKeyShortcuts}
          />
        </Suspense>
      )}
    </>
  );
}
