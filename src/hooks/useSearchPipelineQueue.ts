import {
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
  useCallback,
  useMemo,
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

  const actions = useMemo(
    () => ({
      handlePipelineReady: () => {
        for (const a of pendingActionsRef.current.splice(0)) enqueueOrRun(a);
      },
      clearPendingActions: () => {
        pendingActionsRef.current = [];
      },
      handleSubmitQuery: (query?: string) =>
        enqueueOrRun({ type: "submit", query }),
      handleClearAllSearch: () => enqueueOrRun({ type: "clear" }),
      handleSuggestionClick: (suggestion: string) =>
        enqueueOrRun({ type: "suggestion", suggestion }),
      handleBrowseWithPreload: (categoryId?: number) =>
        enqueueOrRun({ type: "browse", categoryId }),
      handleApplySavedSearch: (recipe: SavedSearchRecipe) =>
        enqueueOrRun({ type: "applySaved", state: recipe.state, recipe }),
      handleApplySavedSearchState: (
        state: UrlSearchState,
        recipe?: SavedSearchRecipe
      ) => enqueueOrRun({ type: "applySaved", state, recipe }),
      handleReplayRecentSearch: (entry: RecentSearchEntry) =>
        enqueueOrRun({ type: "replayRecent", entry }),
      handleCancelSearch: () => {
        if (pipelineActionsRef.current) {
          pipelineActionsRef.current.cancelSearch();
          return;
        }
        const hadPending = pendingActionsRef.current.splice(0).length > 0;
        setLoading(false);
        if (hadPending) notifyInfo("Search cancelled by user");
      },
      handleCategoriesChange: (categories: number[]) =>
        pipelineActionsRef.current
          ? pipelineActionsRef.current.handleCategoriesChange(categories)
          : setSelectedCategories(categories),
      handleRetryFailedIndexers: (failedIds: string[]) =>
        pipelineActionsRef.current?.handleRetryFailedIndexers(failedIds),
      handleSelectQualityPreset: (preset: QualityPresetId) =>
        pipelineActionsRef.current
          ? pipelineActionsRef.current.handleQualityPresetChange(preset)
          : setQualityPresetState(preset),
      buildCurrentUrlState: (): UrlSearchState =>
        pipelineActionsRef.current
          ? pipelineActionsRef.current.buildUrlState()
          : buildUrlStateFromSnapshot(stateRef.current),
    }),
    [
      enqueueOrRun,
      notifyInfo,
      setLoading,
      setQualityPresetState,
      setSelectedCategories,
      stateRef,
    ]
  );

  const fallbacks = useShellFallbackActions(pipelineActionsRef);

  return {
    searchPipelineMounted,
    pipelineActionsRef,
    ...actions,
    ...fallbacks,
  };
}
