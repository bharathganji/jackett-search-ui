import {
  type ReactNode,
  type RefObject,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type {
  DownloadClientsSnapshot,
  DownloadQueueSnapshot,
} from "@/components/lazy/DownloadsSubsystemController";
import type { DownloadTorrentItem } from "@/lib/api";
import type { DownloadRoutingContext } from "@/lib/downloadRouting";

const EMPTY_QUEUE_MEMBERSHIP: readonly DownloadTorrentItem[] = [];

function hasSameQueueMembership(
  prev: readonly DownloadTorrentItem[],
  next: readonly DownloadTorrentItem[]
): boolean {
  if (prev === next) return true;
  if (prev.length !== next.length) return false;
  for (let i = 0; i < prev.length; i += 1) {
    const a = prev[i]!;
    const b = next[i]!;
    if (a.info_hash !== b.info_hash || a.name !== b.name) {
      return false;
    }
  }
  return true;
}

export interface DownloadClientsSlice {
  downloadClientsState: DownloadClientsSnapshot;
  downloadRouting: DownloadRoutingContext | undefined;
}

export interface DownloadBadgesSlice {
  liveBadgeByHash: DownloadQueueSnapshot["liveBadgeByHash"];
  liveInfoHashes: DownloadQueueSnapshot["liveInfoHashes"];
}

export interface DownloadSummarySlice {
  downloadingCount: number;
  totalCount: number;
}

export interface DownloadsUiState {
  isDownloadsDrawerOpen: boolean;
  downloadsMounted: boolean;
  downloadsButtonRef: RefObject<HTMLButtonElement | null>;
}

export interface DownloadsActions {
  openDownloadsDrawer: () => void;
  closeDownloadsDrawer: () => void;
  mountDownloads: () => void;
  publishClientsSlice: (slice: DownloadClientsSlice) => void;
  publishFreeSpace: (freeSpaceBytes: number | null) => void;
  publishQueueSlice: (queue: DownloadQueueSnapshot) => void;
}

const DownloadClientsContext = createContext<DownloadClientsSlice | null>(null);
const DownloadFreeSpaceContext = createContext<number | null>(null);
const DownloadBadgeContext = createContext<DownloadBadgesSlice | null>(null);
const DownloadQueueMembershipContext = createContext<
  readonly DownloadTorrentItem[]
>(EMPTY_QUEUE_MEMBERSHIP);
const DownloadSummaryContext = createContext<DownloadSummarySlice | null>(null);
const DownloadQueueContext = createContext<DownloadQueueSnapshot | null>(null);
const DownloadsUiContext = createContext<DownloadsUiState | null>(null);
const DownloadsActionsContext = createContext<DownloadsActions | null>(null);

interface DownloadsProviderProps {
  children: ReactNode;
  initialMounted?: boolean;
}

export function DownloadsProvider({
  children,
  initialMounted = false,
}: DownloadsProviderProps) {
  const [isDownloadsDrawerOpen, setIsDownloadsDrawerOpen] = useState(false);
  const [downloadsMounted, setDownloadsMounted] = useState(initialMounted);
  const [clientsSlice, setClientsSlice] = useState<DownloadClientsSlice | null>(
    null
  );
  const [freeSpaceBytes, setFreeSpaceBytes] = useState<number | null>(null);
  const [badgesSlice, setBadgesSlice] = useState<DownloadBadgesSlice | null>(
    null
  );
  const [queueMembership, setQueueMembership] = useState<
    readonly DownloadTorrentItem[]
  >(EMPTY_QUEUE_MEMBERSHIP);
  const [summarySlice, setSummarySlice] = useState<DownloadSummarySlice | null>(
    null
  );
  const [queueSlice, setQueueSlice] = useState<DownloadQueueSnapshot | null>(
    null
  );
  const downloadsButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (downloadsMounted) return;
    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const id = window.requestIdleCallback(() => setDownloadsMounted(true), {
        timeout: 1500,
      });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(() => setDownloadsMounted(true), 1500);
    return () => clearTimeout(timer);
  }, [downloadsMounted]);

  const openDownloadsDrawer = useCallback(() => {
    setDownloadsMounted(true);
    setIsDownloadsDrawerOpen(true);
  }, []);

  const closeDownloadsDrawer = useCallback(() => {
    setIsDownloadsDrawerOpen(false);
  }, []);

  const mountDownloads = useCallback(() => {
    setDownloadsMounted(true);
  }, []);

  const publishClientsSlice = useCallback((slice: DownloadClientsSlice) => {
    setClientsSlice((prev) =>
      prev &&
      prev.downloadClientsState === slice.downloadClientsState &&
      prev.downloadRouting === slice.downloadRouting
        ? prev
        : slice
    );
  }, []);

  const publishFreeSpace = useCallback((next: number | null) => {
    setFreeSpaceBytes((prev) => (prev === next ? prev : next));
  }, []);

  const publishQueueSlice = useCallback((queue: DownloadQueueSnapshot) => {
    setQueueSlice((prev) => (prev === queue ? prev : queue));
    setBadgesSlice((prev) =>
      prev &&
      prev.liveBadgeByHash === queue.liveBadgeByHash &&
      prev.liveInfoHashes === queue.liveInfoHashes
        ? prev
        : {
            liveBadgeByHash: queue.liveBadgeByHash,
            liveInfoHashes: queue.liveInfoHashes,
          }
    );
    const nextTorrents = queue.torrents ?? EMPTY_QUEUE_MEMBERSHIP;
    setQueueMembership((prev) =>
      hasSameQueueMembership(prev, nextTorrents) ? prev : nextTorrents
    );
    const nextTotalCount = nextTorrents.length;
    setSummarySlice((prev) =>
      prev &&
      prev.downloadingCount === queue.downloadingCount &&
      prev.totalCount === nextTotalCount
        ? prev
        : {
            downloadingCount: queue.downloadingCount,
            totalCount: nextTotalCount,
          }
    );
  }, []);

  const uiState = useMemo<DownloadsUiState>(
    () => ({
      isDownloadsDrawerOpen,
      downloadsMounted,
      downloadsButtonRef,
    }),
    [downloadsMounted, isDownloadsDrawerOpen]
  );

  const actions = useMemo<DownloadsActions>(
    () => ({
      openDownloadsDrawer,
      closeDownloadsDrawer,
      mountDownloads,
      publishClientsSlice,
      publishFreeSpace,
      publishQueueSlice,
    }),
    [
      closeDownloadsDrawer,
      mountDownloads,
      openDownloadsDrawer,
      publishClientsSlice,
      publishFreeSpace,
      publishQueueSlice,
    ]
  );

  return (
    <DownloadsActionsContext.Provider value={actions}>
      <DownloadsUiContext.Provider value={uiState}>
        <DownloadClientsContext.Provider value={clientsSlice}>
          <DownloadFreeSpaceContext.Provider value={freeSpaceBytes}>
            <DownloadBadgeContext.Provider value={badgesSlice}>
              <DownloadQueueMembershipContext.Provider value={queueMembership}>
                <DownloadSummaryContext.Provider value={summarySlice}>
                  <DownloadQueueContext.Provider value={queueSlice}>
                    {children}
                  </DownloadQueueContext.Provider>
                </DownloadSummaryContext.Provider>
              </DownloadQueueMembershipContext.Provider>
            </DownloadBadgeContext.Provider>
          </DownloadFreeSpaceContext.Provider>
        </DownloadClientsContext.Provider>
      </DownloadsUiContext.Provider>
    </DownloadsActionsContext.Provider>
  );
}

/* eslint-disable react-refresh/only-export-components */
export function useDownloadClientsState(): DownloadClientsSlice | null {
  return useContext(DownloadClientsContext);
}

export function useDownloadFreeSpace(): number | null {
  return useContext(DownloadFreeSpaceContext);
}

export function useDownloadBadges(): DownloadBadgesSlice | null {
  return useContext(DownloadBadgeContext);
}

export function useDownloadQueueMembership(): readonly DownloadTorrentItem[] {
  return useContext(DownloadQueueMembershipContext);
}

export function useDownloadQueueSummary(): DownloadSummarySlice | null {
  return useContext(DownloadSummaryContext);
}

export function useDownloadQueueState(): DownloadQueueSnapshot | null {
  return useContext(DownloadQueueContext);
}

export function useDownloadsUi(): DownloadsUiState | null {
  return useContext(DownloadsUiContext);
}

export function useDownloadsActions(): DownloadsActions | null {
  return useContext(DownloadsActionsContext);
}
