import {
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
  useCallback,
  useRef,
  useState,
} from "react";

import { preloadResultsChunks } from "@/components/jackettLazyChunks";
import type { SearchPipelineHandle } from "@/components/lazy/SearchPipelineController";
import { useShellFallbackActions } from "@/hooks/useHydrateUrlSearchState";
import type { RecentSearchEntry } from "@/hooks/useRecentSearches";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import type { SearchSyncStateSnapshot } from "@/hooks/useSearchUrlSync";
import {
  type PendingSearchAction,
  buildUrlStateFromSnapshot,
  dispatchPipelineAction,
} from "@/lib/searchActionHelpers";
import type { UrlSearchState } from "@/lib/urlSearchStateDefaults";
import type { QualityPresetId } from "@/types/search";

export interface UseSearchPipelineQueueProps {
  hasInitialUrlSearch: boolean;
  stateRef: MutableRefObject<SearchSyncStateSnapshot>;
  mountSavedAndProfiles: () => void;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setSelectedCategories: Dispatch<SetStateAction<number[]>>;
  setQualityPresetState: Dispatch<SetStateAction<QualityPresetId>>;
  notifyInfo: (msg: string) => void;
}

function useQueuedActionWrappers(
  enqueueOrRun: (action: PendingSearchAction) => void
) {
  const handleSubmitQuery = useCallback(
    (query?: string) => enqueueOrRun({ type: "submit", query }),
    [enqueueOrRun]
  );
  const handleClearAllSearch = useCallback(
    () => enqueueOrRun({ type: "clear" }),
    [enqueueOrRun]
  );
  const handleSuggestionClick = useCallback(
    (suggestion: string) => enqueueOrRun({ type: "suggestion", suggestion }),
    [enqueueOrRun]
  );
  const handleBrowseWithPreload = useCallback(
    (categoryId?: number) => enqueueOrRun({ type: "browse", categoryId }),
    [enqueueOrRun]
  );
  const handleApplySavedSearch = useCallback(
    (recipe: SavedSearchRecipe) =>
      enqueueOrRun({ type: "applySaved", state: recipe.state, recipe }),
    [enqueueOrRun]
  );
  const handleApplySavedSearchState = useCallback(
    (state: UrlSearchState, recipe?: SavedSearchRecipe) =>
      enqueueOrRun({ type: "applySaved", state, recipe }),
    [enqueueOrRun]
  );
  const handleReplayRecentSearch = useCallback(
    (entry: RecentSearchEntry) => enqueueOrRun({ type: "replayRecent", entry }),
    [enqueueOrRun]
  );
  return {
    handleSubmitQuery,
    handleClearAllSearch,
    handleSuggestionClick,
    handleBrowseWithPreload,
    handleApplySavedSearch,
    handleApplySavedSearchState,
    handleReplayRecentSearch,
  };
}

export function useSearchPipelineQueue({
  hasInitialUrlSearch,
  stateRef,
  mountSavedAndProfiles,
  setLoading,
  setSelectedCategories,
  setQualityPresetState,
  notifyInfo,
}: UseSearchPipelineQueueProps) {
  const [searchPipelineMounted, setSearchPipelineMounted] =
    useState(hasInitialUrlSearch);
  const pipelineActionsRef = useRef<SearchPipelineHandle | null>(null);
  const pendingActionsRef = useRef<PendingSearchAction[]>([]);

  const enqueueOrRun = useCallback(
    (action: PendingSearchAction) => {
      const h = pipelineActionsRef.current;
      if (h) {
        dispatchPipelineAction(h, action);
        return;
      }
      preloadResultsChunks();
      setSearchPipelineMounted(true);
      mountSavedAndProfiles();
      if (action.type !== "clear") setLoading(true);
      pendingActionsRef.current.push(action);
    },
    [mountSavedAndProfiles, setLoading]
  );

  const handlePipelineReady = useCallback(() => {
    const queued = pendingActionsRef.current.splice(0);
    for (const action of queued) enqueueOrRun(action);
  }, [enqueueOrRun]);

  const clearPendingActions = useCallback(() => {
    pendingActionsRef.current = [];
  }, []);

  const queuedWrappers = useQueuedActionWrappers(enqueueOrRun);

  const handleCancelSearch = useCallback(() => {
    if (pipelineActionsRef.current) {
      pipelineActionsRef.current.cancelSearch();
      return;
    }
    const hadPending = pendingActionsRef.current.length > 0;
    pendingActionsRef.current = [];
    setLoading(false);
    if (hadPending) {
      notifyInfo("Search cancelled by user");
    }
  }, [notifyInfo, setLoading]);

  const handleCategoriesChange = useCallback(
    (categories: number[]) => {
      if (pipelineActionsRef.current) {
        pipelineActionsRef.current.handleCategoriesChange(categories);
      } else {
        setSelectedCategories(categories);
      }
    },
    [setSelectedCategories]
  );

  const handleRetryFailedIndexers = useCallback(
    (failedIds: string[]) =>
      pipelineActionsRef.current?.handleRetryFailedIndexers(failedIds),
    []
  );

  const handleSelectQualityPreset = useCallback(
    (preset: QualityPresetId) =>
      pipelineActionsRef.current
        ? pipelineActionsRef.current.handleQualityPresetChange(preset)
        : setQualityPresetState(preset),
    [setQualityPresetState]
  );

  const buildCurrentUrlState = useCallback(
    (): UrlSearchState =>
      pipelineActionsRef.current
        ? pipelineActionsRef.current.buildUrlState()
        : buildUrlStateFromSnapshot(stateRef.current),
    [stateRef]
  );

  const {
    handleCopyFallback,
    handleBulkCopyFallback,
    handleExportTxtFallback,
  } = useShellFallbackActions(pipelineActionsRef);

  return {
    searchPipelineMounted,
    pipelineActionsRef,
    clearPendingActions,
    handlePipelineReady,
    ...queuedWrappers,
    handleCancelSearch,
    handleCategoriesChange,
    handleRetryFailedIndexers,
    handleSelectQualityPreset,
    buildCurrentUrlState,
    handleCopyFallback,
    handleBulkCopyFallback,
    handleExportTxtFallback,
  };
}
