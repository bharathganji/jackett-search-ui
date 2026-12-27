import { Suspense, lazy } from "react";

import { useDownloadBadges } from "@/contexts/DownloadsContext";
import type { FocusTargetCandidate } from "@/hooks/useFocusRestoration";
import type { DownloadTorrentItem } from "@/lib/api";
import type {
  DownloadRoutingContext,
  DownloadSendOverride,
} from "@/lib/downloadRouting";
import type { LiveStatusBadge } from "@/lib/downloadStatus";
import type { QualityProfile } from "@/lib/qualityProfiles";
import { getResultKey } from "@/lib/resultNormalizer";
import type {
  JackettSearchResult,
  StructuredSearchParams,
} from "@/types/search";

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
  compareRestoreEl: FocusTargetCandidate | FocusTargetCandidate[] | undefined;
  showShortcutsModal: boolean;
  onCloseShortcuts: () => void;
  shortcutsRestoreEl: HTMLElement | null;
  singleKeyShortcutsEnabled: boolean;
  onToggleSingleKeyShortcuts: () => void;
  onCopy: (type: "magnet" | "source" | "infohash", content: string) => void;
  savedKeys?: Set<string> | undefined;
  onToggleSave?: ((result: JackettSearchResult) => void) | undefined;
  onSendToClient?:
    | ((
        result: JackettSearchResult,
        keyOverride?: string,
        sendOverride?: DownloadSendOverride
      ) => void)
    | undefined;
  activeClientName?: string | undefined;
  downloadRouting?: DownloadRoutingContext | undefined;
  sendingKeys?: Set<string> | undefined;
  sentKeys?: Set<string> | undefined;
  liveStatusByHash?: ReadonlyMap<string, DownloadTorrentItem> | undefined;
  liveBadgeByHash?: ReadonlyMap<string, LiveStatusBadge> | undefined;
  onPivotMediaSearch?: ((params: StructuredSearchParams) => void) | undefined;
  onFilterReleaseGroup?: ((group: string) => void) | undefined;
  onFilterGenre?: ((genre: string) => void) | undefined;
  onFilterTag?: ((tag: string) => void) | undefined;
  activeQualityProfile?: QualityProfile | undefined;
  onRemoveCompareItem?: ((key: string) => void) | undefined;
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
  downloadRouting,
  sendingKeys,
  sentKeys,
  liveStatusByHash,
  liveBadgeByHash,
  onPivotMediaSearch,
  onFilterReleaseGroup,
  onFilterGenre,
  onFilterTag,
  activeQualityProfile,
  onRemoveCompareItem,
}: ResultsOverlaysProps) {
  const contextBadges = useDownloadBadges();
  const effectiveLiveBadgeByHash =
    liveBadgeByHash ?? contextBadges?.liveBadgeByHash;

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
            downloadRouting={downloadRouting}
            sendingKeys={sendingKeys}
            sentKeys={sentKeys}
            liveStatusByHash={liveStatusByHash}
            liveBadgeByHash={effectiveLiveBadgeByHash}
            onPivotMediaSearch={onPivotMediaSearch}
            onFilterReleaseGroup={onFilterReleaseGroup}
            onFilterGenre={onFilterGenre}
            onFilterTag={onFilterTag}
            activeQualityProfile={activeQualityProfile}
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
            sendingKeys={sendingKeys}
            sentKeys={sentKeys}
            liveStatusByHash={liveStatusByHash}
            liveBadgeByHash={effectiveLiveBadgeByHash}
            activeQualityProfile={activeQualityProfile}
            onRemoveItem={onRemoveCompareItem}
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
