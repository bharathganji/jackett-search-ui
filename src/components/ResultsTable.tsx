import { memo, useCallback, useId, useMemo, useRef, useState } from "react";

import type { TableVirtuosoHandle } from "react-virtuoso";

import { Card } from "@/components/ui/card";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import { useControlledResultsFilters } from "@/hooks/useControlledResultsFilters";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import { useResultsAnnouncer } from "@/hooks/useResultsAnnouncer";
import { useResultsBadgeActions } from "@/hooks/useResultsBadgeActions";
import { useResultsKeyboardNav } from "@/hooks/useResultsKeyboardNav";
import { useResultsSelection } from "@/hooks/useResultsSelection";
import { useResultsTableOverlayState } from "@/hooks/useResultsTableOverlayState";
import { useSafeTimers } from "@/hooks/useSafeTimers";
import type { BatchSendOverride } from "@/lib/downloadRouting";
import {
  extractSucceededResultKeys,
  stabilizeLiveInfoHashesFromSources,
} from "@/lib/downloadStatus";
import { countActiveFacetFilters } from "@/lib/facetMatching";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityProfiles";
import {
  GROUP_BY_QUALITY_STORAGE_KEY,
  type QualityTierId,
  buildQualityTierDisplay,
} from "@/lib/qualityTierGrouping";
import { parseFilterQuery } from "@/lib/searchScoring";
import type { JackettSearchResult } from "@/types/search";

import { useFilteredResults } from "../hooks/useFilteredResults";
import { ResultsOverlays } from "./results/ResultsOverlays";
import { ResultsTableContentSection } from "./results/ResultsTableContentSection";
import { ResultsTableHeaderSection } from "./results/ResultsTableHeaderSection";
import type { ResultsTableProps } from "./results/types";

export const ResultsTable = memo(function ResultsTable({
  results,
  searchQuery,
  isStreaming = false,
  onCopy,
  indexerFilter,
  filterSort,
  qualityAndRules,
  savedAndExport,
  downloads,
}: ResultsTableProps) {
  const {
    selectedIndexerFilters,
    onToggleIndexerFilter,
    onClearIndexerFilters,
  } = indexerFilter;
  const qualityPreset =
    qualityAndRules?.qualityPreset ?? DEFAULT_QUALITY_PRESET;
  const releaseRules = qualityAndRules?.releaseRules;
  const bypassReleaseRules = qualityAndRules?.bypassReleaseRules ?? false;
  const onBulkSendToClient = downloads?.onBulkSendToClient;
  const headingId = useId();
  const { announcePolite } = useAnnouncer();
  const { restoreFocus } = useFocusRestoration();
  const { schedule, clear } = useSafeTimers();
  const overlays = useResultsTableOverlayState({ onCopy, schedule });

  const filters = useControlledResultsFilters({
    filterInput: filterSort?.filterInput,
    onFilterInputChange: filterSort?.onFilterInputChange,
    sortField: filterSort?.sortField,
    sortDirection: filterSort?.sortDirection,
    onSortChange: filterSort?.onSortChange,
    qualityPreset: qualityAndRules?.qualityPreset,
    onQualityPresetChange: qualityAndRules?.onQualityPresetChange,
    facetFilters: filterSort?.facetFilters,
    onFacetFiltersChange: filterSort?.onFacetFiltersChange,
  });
  const {
    filterInput,
    setFilterInput,
    deferredFilter,
    sortField,
    sortDirection,
    facets,
    setFacets,
  } = filters;

  const tableVirtuosoRef = useRef<TableVirtuosoHandle>(null);
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const filterInputRef = useRef<HTMLInputElement>(null);
  const shortcutsBtnRef = useRef<HTMLButtonElement>(null);
  const compareBtnRef = useRef<HTMLButtonElement>(null);
  const saveSearchBtnRef = useRef<HTMLButtonElement>(null);

  const badgeActions = useResultsBadgeActions({
    setFilterInput,
    setFacets,
    onToggleIndexerFilter,
    onClearIndexerFilters,
    onCopySearchLink: savedAndExport?.onCopySearchLink,
    onSaveSearch: savedAndExport?.onSaveSearch,
    searchQuery,
    canMarkSavedSearchSeen: savedAndExport?.canMarkSavedSearchSeen,
    onMarkSavedSearchSeen: savedAndExport?.onMarkSavedSearchSeen,
    filterInputRef,
    saveSearchBtnRef,
    restoreFocus,
    schedule,
  });
  const { isMobile } = badgeActions;

  const prevLiveInfoHashesRef = useRef<Set<string> | undefined>(undefined);
  const liveInfoHashes = useMemo(() => {
    const next = stabilizeLiveInfoHashesFromSources(
      prevLiveInfoHashesRef.current,
      downloads?.liveBadgeByHash,
      downloads?.liveQueueTorrents
    );
    prevLiveInfoHashesRef.current = next;
    return next;
  }, [downloads?.liveBadgeByHash, downloads?.liveQueueTorrents]);
  const activeNewOnly =
    badgeActions.newOnly && Boolean(savedAndExport?.hasSavedSearchBaseline);
  const filtered = useFilteredResults({
    results,
    filter: deferredFilter,
    searchQuery,
    selectedIndexerFilters,
    sortField,
    sortDirection,
    isStreaming,
    qualityPreset,
    customQualityProfiles: qualityAndRules?.customQualityProfiles,
    facets,
    liveInfoHashes,
    sentKeys: downloads?.sentKeys,
    hiddenKeys: qualityAndRules?.hiddenKeys,
    releaseRules,
    bypassReleaseRules,
    newOnly: activeNewOnly,
    unseenKeys: savedAndExport?.unseenKeys,
  });
  const { sortedResults, totalResults } = filtered;
  const [groupByQuality, setGroupByQuality] = useState<boolean>(() => {
    try {
      return localStorage.getItem(GROUP_BY_QUALITY_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [collapsedTiers, setCollapsedTiers] = useState<Set<QualityTierId>>(
    () => new Set()
  );

  const handleToggleGroupByQuality = useCallback(() => {
    setGroupByQuality((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(GROUP_BY_QUALITY_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleToggleTierCollapse = useCallback((tier: QualityTierId) => {
    setCollapsedTiers((prev) => {
      const next = new Set(prev);
      if (next.has(tier)) {
        next.delete(tier);
      } else {
        next.add(tier);
      }
      return next;
    });
  }, []);

  const groupedDisplay = useMemo(
    () =>
      groupByQuality
        ? buildQualityTierDisplay(sortedResults, collapsedTiers)
        : null,
    [collapsedTiers, groupByQuality, sortedResults]
  );
  const effectiveVisibleResults = groupedDisplay
    ? groupedDisplay.visibleResults
    : sortedResults;

  const { handleOpenShortcuts: openShortcutsOverlay } = overlays;
  const handleOpenShortcuts = useCallback(() => {
    openShortcutsOverlay(shortcutsBtnRef.current);
  }, [openShortcutsOverlay]);

  const hasPublishDates = useMemo(
    () => results.some((r) => Boolean(r.PublishDate)),
    [results]
  );
  const activeFacetCount = countActiveFacetFilters(facets);
  const isAnyFilterActive =
    filterInput.trim().length > 0 ||
    selectedIndexerFilters.length > 0 ||
    activeFacetCount > 0 ||
    activeNewOnly;
  const hasActiveReleaseRules = Boolean(
    releaseRules?.blockedGroups.length || releaseRules?.blockedKeywords.length
  );
  const parsedFilter = useMemo(
    () => parseFilterQuery(filterInput),
    [filterInput]
  );
  const showVideoFacetGroups =
    filtered.hasVideoFacets ||
    facets.qualities.length > 0 ||
    facets.codecs.length > 0 ||
    facets.sources.length > 0 ||
    facets.hdr.length > 0;

  const selection = useResultsSelection({
    sortedResults: effectiveVisibleResults,
    searchQuery,
    announcePolite,
    restoreFocus,
    filterInputRef,
  });
  const { rowKeys, selectedVisibleResults, deselectResults, selectResults } =
    selection;

  const handleStageMissingEpisodes = useCallback(
    (items: JackettSearchResult[]) => {
      setFacets((prev) =>
        prev.episodes && prev.episodes.length > 0
          ? { ...prev, episodes: [] }
          : prev
      );
      selectResults(items);
    },
    [setFacets, selectResults]
  );

  const handleBulkSendToClient = useCallback(
    async (
      itemsToSend: JackettSearchResult[],
      batchOverride?: BatchSendOverride
    ) => {
      if (!onBulkSendToClient) return null;
      const response = await onBulkSendToClient(itemsToSend, batchOverride);
      const succeeded = extractSucceededResultKeys(
        itemsToSend,
        response ?? null
      );
      if (succeeded.size > 0) deselectResults(succeeded);
      return response ?? null;
    },
    [onBulkSendToClient, deselectResults]
  );

  const { activeRowIndex, setActiveRowIndex } = useResultsKeyboardNav({
    resultsCount: results.length,
    sortedResults: effectiveVisibleResults,
    rowKeys,
    searchQuery,
    isMobile,
    singleKeyShortcutsEnabled: overlays.singleKeyShortcutsEnabled,
    filterInputRef,
    shortcutsBtnRef,
    tableVirtuosoRef,
    tableContainerRef,
    announcePolite,
    restoreFocus,
    onRowCopy: overlays.handleRowCopy,
    onOpenShortcuts: overlays.handleOpenShortcuts,
    onInspectResult: overlays.handleInspectDetails,
    onToggleSave: savedAndExport?.onToggleSave,
    onSendToClient: downloads?.onSendToClient,
    hasRemoteClient: Boolean(downloads?.onSendToClient),
    sendingKeys: downloads?.sendingKeys,
  });

  useResultsAnnouncer({
    isStreaming,
    deferredFilter,
    isAnyFilterActive,
    totalUnfilteredCount: results.length,
    totalResults,
    selectedIndexerFilterCount: selectedIndexerFilters.length,
    sortField: filters.sortField,
    sortDirection: filters.sortDirection,
    announcePolite,
    schedule,
    clear,
  });

  if (results.length === 0) return null;

  return (
    <section aria-labelledby={headingId}>
      <Card className="border-border bg-background shadow-sm rounded-xl overflow-hidden relative">
        <ResultsTableHeaderSection
          headingId={headingId}
          resultsCount={results.length}
          isStreaming={isStreaming}
          selectedIndexerFilterCount={selectedIndexerFilters.length}
          hasPublishDates={hasPublishDates}
          isAnyFilterActive={isAnyFilterActive}
          activeFacetCount={activeFacetCount}
          hasActiveReleaseRules={hasActiveReleaseRules}
          bypassReleaseRules={bypassReleaseRules}
          qualityPreset={qualityPreset}
          activeNewOnly={activeNewOnly}
          exclusions={parsedFilter.exclusions}
          showVideoFacetGroups={showVideoFacetGroups}
          liveInfoHashes={liveInfoHashes}
          filters={filters}
          filtered={filtered}
          badgeActions={badgeActions}
          filterInputRef={filterInputRef}
          saveSearchBtnRef={saveSearchBtnRef}
          shortcutsBtnRef={shortcutsBtnRef}
          onOpenShortcuts={handleOpenShortcuts}
          onStageMissingEpisodes={handleStageMissingEpisodes}
          groupByQuality={groupByQuality}
          onToggleGroupByQuality={handleToggleGroupByQuality}
          qualityAndRules={qualityAndRules}
          savedAndExport={savedAndExport}
          downloads={downloads}
        />

        <ResultsTableContentSection
          resultsCount={results.length}
          sortedResults={effectiveVisibleResults}
          searchQuery={searchQuery}
          selectedIndexerFilterCount={selectedIndexerFilters.length}
          activeFacetCount={activeFacetCount}
          qualityPreset={qualityPreset}
          activeQualityProfile={filtered.activeQualityProfile}
          activeRowIndex={activeRowIndex}
          onRowActivate={setActiveRowIndex}
          filters={filters}
          selection={selection}
          overlays={overlays}
          badgeActions={badgeActions}
          tableVirtuosoRef={tableVirtuosoRef}
          tableContainerRef={tableContainerRef}
          compareBtnRef={compareBtnRef}
          onBulkSendToClient={
            onBulkSendToClient ? handleBulkSendToClient : undefined
          }
          announcePolite={announcePolite}
          groupByQuality={groupByQuality}
          onToggleGroupByQuality={handleToggleGroupByQuality}
          groupedDisplayRows={groupedDisplay?.displayRows}
          onToggleTierCollapse={handleToggleTierCollapse}
          qualityAndRules={qualityAndRules}
          savedAndExport={savedAndExport}
          downloads={downloads}
        />
      </Card>

      <ResultsOverlays
        inspectedResult={overlays.inspectedResult}
        onCloseDetails={overlays.handleCloseDetails}
        drawerRestoreEl={overlays.drawerRestoreEl}
        showCompareModal={overlays.showCompareModal}
        onCloseCompare={overlays.handleCloseCompare}
        selectedVisibleResults={selectedVisibleResults}
        compareRestoreEl={[compareBtnRef, filterInputRef, shortcutsBtnRef]}
        showShortcutsModal={overlays.showShortcutsModal}
        onCloseShortcuts={overlays.handleCloseShortcuts}
        shortcutsRestoreEl={overlays.shortcutsRestoreEl}
        singleKeyShortcutsEnabled={overlays.singleKeyShortcutsEnabled}
        onToggleSingleKeyShortcuts={() =>
          overlays.setSingleKeyShortcutsEnabled((p) => !p)
        }
        onCopy={onCopy}
        savedKeys={savedAndExport?.savedKeys}
        onToggleSave={savedAndExport?.onToggleSave}
        onSendToClient={downloads?.onSendToClient}
        activeClientName={downloads?.activeClientName}
        downloadRouting={downloads?.downloadRouting}
        sendingKeys={downloads?.sendingKeys}
        sentKeys={downloads?.sentKeys}
        liveStatusByHash={downloads?.liveStatusByHash}
        liveBadgeByHash={downloads?.liveBadgeByHash}
        onPivotMediaSearch={filterSort?.onPivotMediaSearch}
        onFilterReleaseGroup={badgeActions.handleFilterReleaseGroup}
        onFilterGenre={badgeActions.handleFilterGenre}
        onFilterTag={badgeActions.handleFilterTag}
        activeQualityProfile={filtered.activeQualityProfile}
        onRemoveCompareItem={(key) => deselectResults(new Set([key]))}
      />
    </section>
  );
});
