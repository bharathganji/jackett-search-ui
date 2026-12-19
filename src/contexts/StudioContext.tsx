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

import type { StudioAndListsSnapshot } from "@/components/lazy/StudioAndListsController";
import type { StudioTab } from "@/components/studio/QualityRulesStudioModal";
import { readInitialSavedTorrentsCount } from "@/lib/savedTorrentsCount";

export interface StudioUiState {
  savedDrawerOpen: boolean;
  backupModalOpen: boolean;
  pendingStudioTab: StudioTab | null;
  savedCount: number;
  studioModalOpen: boolean;
  savedButtonRef: RefObject<HTMLButtonElement | null>;
  backupButtonRef: RefObject<HTMLButtonElement | null>;
}

export interface StudioActions {
  openSavedDrawer: () => void;
  closeSavedDrawer: () => void;
  openBackupModal: () => void;
  closeBackupModal: () => void;
  requestOpenStudio: (tab?: StudioTab) => void;
  publishStudioSnapshot: (snapshot: StudioAndListsSnapshot) => void;
}

const StudioSnapshotContext = createContext<StudioAndListsSnapshot | null>(
  null
);
const StudioUiContext = createContext<StudioUiState | null>(null);
const StudioActionsContext = createContext<StudioActions | null>(null);

interface StudioProviderProps {
  children: ReactNode;
}

export function StudioProvider({ children }: StudioProviderProps) {
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [pendingStudioTab, setPendingStudioTab] = useState<StudioTab | null>(
    null
  );
  const [studioSnapshot, setStudioSnapshot] =
    useState<StudioAndListsSnapshot | null>(null);
  const [initialSavedCount] = useState<number>(() =>
    readInitialSavedTorrentsCount()
  );

  const savedButtonRef = useRef<HTMLButtonElement | null>(null);
  const backupButtonRef = useRef<HTMLButtonElement | null>(null);
  const studioSnapshotRef = useRef<StudioAndListsSnapshot | null>(null);
  studioSnapshotRef.current = studioSnapshot;

  useEffect(() => {
    if (pendingStudioTab && studioSnapshot) {
      studioSnapshot.studio.openStudio(pendingStudioTab);
      setPendingStudioTab(null);
    }
  }, [pendingStudioTab, studioSnapshot]);

  const openSavedDrawer = useCallback(() => {
    setSavedDrawerOpen(true);
  }, []);

  const closeSavedDrawer = useCallback(() => {
    setSavedDrawerOpen(false);
  }, []);

  const openBackupModal = useCallback(() => {
    setBackupModalOpen(true);
  }, []);

  const closeBackupModal = useCallback(() => {
    setBackupModalOpen(false);
  }, []);

  const requestOpenStudio = useCallback((tab?: StudioTab) => {
    const resolvedTab = tab ?? "profiles";
    if (studioSnapshotRef.current) {
      studioSnapshotRef.current.studio.openStudio(resolvedTab);
    } else {
      setPendingStudioTab(resolvedTab);
    }
  }, []);

  const publishStudioSnapshot = useCallback(
    (snapshot: StudioAndListsSnapshot) => {
      setStudioSnapshot((prev) => (prev === snapshot ? prev : snapshot));
    },
    []
  );

  const savedCount =
    studioSnapshot?.savedTorrentsState.savedTorrents.length ??
    initialSavedCount;
  const studioModalOpen = studioSnapshot?.studio.studioModalOpen ?? false;

  const uiState = useMemo<StudioUiState>(
    () => ({
      savedDrawerOpen,
      backupModalOpen,
      pendingStudioTab,
      savedCount,
      studioModalOpen,
      savedButtonRef,
      backupButtonRef,
    }),
    [
      backupModalOpen,
      pendingStudioTab,
      savedCount,
      savedDrawerOpen,
      studioModalOpen,
    ]
  );

  const actions = useMemo<StudioActions>(
    () => ({
      openSavedDrawer,
      closeSavedDrawer,
      openBackupModal,
      closeBackupModal,
      requestOpenStudio,
      publishStudioSnapshot,
    }),
    [
      closeBackupModal,
      closeSavedDrawer,
      openBackupModal,
      openSavedDrawer,
      publishStudioSnapshot,
      requestOpenStudio,
    ]
  );

  return (
    <StudioActionsContext.Provider value={actions}>
      <StudioUiContext.Provider value={uiState}>
        <StudioSnapshotContext.Provider value={studioSnapshot}>
          {children}
        </StudioSnapshotContext.Provider>
      </StudioUiContext.Provider>
    </StudioActionsContext.Provider>
  );
}

/* eslint-disable react-refresh/only-export-components */
export function useStudioSnapshot(): StudioAndListsSnapshot | null {
  return useContext(StudioSnapshotContext);
}

export function useStudioUi(): StudioUiState | null {
  return useContext(StudioUiContext);
}

export function useStudioActions(): StudioActions | null {
  return useContext(StudioActionsContext);
}
