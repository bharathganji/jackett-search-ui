import { memo, useCallback, useId, useMemo, useRef, useState } from "react";

import type { TableVirtuosoHandle } from "react-virtuoso";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
import { extractSucceededResultKeys } from "@/lib/downloadStatus";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityProfiles";
import { countActiveFacetFilters, parseFilterQuery } from "@/lib/searchUtils";
import {
  DEFAULT_FACET_FILTERS,
  type JackettSearchResult,
} from "@/types/search";

import { useFilteredResults } from "../hooks/useFilteredResults";
import { EmptyFilterState } from "./EmptyFilterState";
import { BulkActionBar } from "./results/BulkActionBar";
import { MobileSortBar } from "./results/MobileSortBar";
import { ResultsFacetToolbar } from "./results/ResultsFacetToolbar";
import { ResultsOverlays } from "./results/ResultsOverlays";
import { ResultsToolbarHeader } from "./results/ResultsToolbarHeader";
import { ResultsVirtuosoView } from "./results/ResultsVirtuosoView";
import { SaveSearchForm } from "./results/SaveSearchForm";
import { TvEpisodeCoverageMatrix } from "./results/TvEpisodeCoverageMatrix";
import type { ResultsTableProps } from "./results/types";

export const ResultsTable = memo(function ResultsTable(
  props: ResultsTableProps
) {
  const {
    results,
    onCopy,
    selectedIndexerFilters,
    onToggleIndexerFilter,
    searchQuery,
    onClearIndexerFilters,
    isStreaming = false,
    qualityPreset = DEFAULT_QUALITY_PRESET,
    onBulkSendToClient,
    releaseRules,
    bypassReleaseRules = false,
  } = props;
  const headingId = useId();
  const { announcePolite } = useAnnouncer();
  const { restoreFocus } = useFocusRestoration();
  const { schedule, clear } = useSafeTimers();
  const overlays = useResultsTableOverlayState({ onCopy, schedule });

  const filters = useControlledResultsFilters(props);
  const {
    filterInput,
    setFilterInput,
    deferredFilter,
    sortField,
    sortDirection,
    facets,
    setFacets,
  } = filters;

  const [newOnly, setNewOnly] = useState(false);

  const tableVirtuosoRef = useRef<TableVirtuosoHandle>(null);
  const filterInputRef = useRef<HTMLInputElement>(null);
  const shortcutsBtnRef = useRef<HTMLButtonElement>(null);
  const compareBtnRef = useRef<HTMLButtonElement>(null);
  const saveSearchBtnRef = useRef<HTMLButtonElement>(null);

  const liveInfoHashes = useMemo(
    () =>
      props.liveBadgeByHash && props.liveBadgeByHash.size > 0
        ? new Set(props.liveBadgeByHash.keys())
        : undefined,
    [props.liveBadgeByHash]
  );
  const activeNewOnly = newOnly && Boolean(props.hasSavedSearchBaseline);
  const filtered = useFilteredResults({
    results,
    filter: deferredFilter,
    searchQuery,
    selectedIndexerFilters,
    sortField,
    sortDirection,
    qualityPreset,
    customQualityProfiles: props.customQualityProfiles,
    facets,
    liveInfoHashes,
    liveQueueTorrents: props.liveQueueTorrents,
    sentKeys: props.sentKeys,
    hiddenKeys: props.hiddenKeys,
    releaseRules,
    bypassReleaseRules,
    newOnly: activeNewOnly,
    unseenKeys: props.unseenKeys,
  });
  const { sortedResults, totalResults } = filtered;

  const badgeActions = useResultsBadgeActions({
    setFilterInput,
    setFacets,
    onToggleIndexerFilter,
    onClearIndexerFilters,
    onCopySearchLink: props.onCopySearchLink,
    onSaveSearch: props.onSaveSearch,
    filterInputRef,
    saveSearchBtnRef,
    restoreFocus,
    schedule,
  });
  const { isMobile, rowDensity, toggleRowDensity } = badgeActions;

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
    sortedResults,
    searchQuery,
    announcePolite,
    restoreFocus,
    filterInputRef,
  });
  const { rowKeys, selectedVisibleResults, deselectResults } = selection;

  const handleStageMissingEpisodes = useCallback(
    (items: JackettSearchResult[]) => {
      setFacets((prev) =>
        prev.episodes && prev.episodes.length > 0
          ? { ...prev, episodes: [] }
          : prev
      );
      selection.selectResults(items);
    },
    [setFacets, selection]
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
    sortedResults,
    rowKeys,
    searchQuery,
    isMobile,
    singleKeyShortcutsEnabled: overlays.singleKeyShortcutsEnabled,
    isOverlayOpen:
      overlays.showShortcutsModal ||
      overlays.showCompareModal ||
      Boolean(overlays.inspectedResult),
    filterInputRef,
    shortcutsBtnRef,
    tableVirtuosoRef,
    announcePolite,
    restoreFocus,
    onRowCopy: overlays.handleRowCopy,
    onOpenShortcuts: overlays.handleOpenShortcuts,
    onInspectResult: overlays.handleInspectDetails,
    onToggleSave: props.onToggleSave,
    onSendToClient: props.onSendToClient,
    hasRemoteClient: Boolean(props.onSendToClient),
    sendingKeys: props.sendingKeys,
  });

  useResultsAnnouncer({
    isStreaming,
    deferredFilter,
    isAnyFilterActive,
    totalUnfilteredCount: results.length,
    totalResults,
    selectedIndexerFilterCount: selectedIndexerFilters.length,
    announcePolite,
    schedule,
    clear,
  });

  if (results.length === 0) return null;

  return (
    <section aria-labelledby={headingId}>
      <Card className="border-border bg-background shadow-sm rounded-xl overflow-hidden relative">
        <CardHeader className="p-3 sm:p-5 sm:pb-4 border-b border-border/30">
          <div className="flex flex-col gap-3 sm:gap-3.5">
            <ResultsToolbarHeader
              headingId={headingId}
              isAnyFilterActive={isAnyFilterActive}
              totalResults={totalResults}
              unfilteredCount={results.length}
              isMobile={isMobile}
              sortField={sortField}
              sortDirection={sortDirection}
              hasPublishDates={hasPublishDates}
              selectedIndexerFilterCount={selectedIndexerFilters.length}
              hasSaveSearch={Boolean(props.onSaveSearch)}
              searchSaved={badgeActions.searchSaved}
              saveSearchBtnRef={saveSearchBtnRef}
              onToggleSaveSearchForm={() => {
                badgeActions.setSaveSearchName(
                  searchQuery.trim() || "Saved search"
                );
                badgeActions.setSavingSearch((prev) => !prev);
              }}
              hasCopySearchLink={Boolean(props.onCopySearchLink)}
              linkCopied={badgeActions.linkCopied}
              onCopySearchLink={badgeActions.handleCopyLinkClick}
              shortcutsBtnRef={shortcutsBtnRef}
              onOpenShortcuts={() =>
                overlays.handleOpenShortcuts(shortcutsBtnRef.current)
              }
              onSort={filters.handleSort}
              qualityPreset={qualityPreset}
              onQualityPresetChange={props.onQualityPresetChange}
              qualityProfiles={props.qualityProfiles}
              onOpenStudio={props.onOpenStudio}
              hasActiveReleaseRules={hasActiveReleaseRules}
              bypassReleaseRules={bypassReleaseRules}
              blockedByRulesCount={filtered.blockedByRulesCount}
              onToggleBypassReleaseRules={props.onToggleBypassReleaseRules}
              hasSavedSearchBaseline={Boolean(props.hasSavedSearchBaseline)}
              canMarkSavedSearchSeen={props.canMarkSavedSearchSeen}
              unseenCount={props.unseenKeys?.size ?? 0}
              newOnly={activeNewOnly}
              onToggleNewOnly={() => setNewOnly((prev) => !prev)}
              onMarkSavedSearchSeen={
                props.onMarkSavedSearchSeen
                  ? () => {
                      if (props.canMarkSavedSearchSeen === false) return;
                      setNewOnly(false);
                      props.onMarkSavedSearchSeen?.();
                    }
                  : undefined
              }
              rowDensity={rowDensity}
              onToggleRowDensity={toggleRowDensity}
            />

            {badgeActions.savingSearch && props.onSaveSearch && (
              <SaveSearchForm
                saveSearchName={badgeActions.saveSearchName}
                onChangeName={badgeActions.setSaveSearchName}
                saveSearchCollection={badgeActions.saveSearchCollection}
                onChangeCollection={badgeActions.setSaveSearchCollection}
                saveSearchTags={badgeActions.saveSearchTags}
                onChangeTags={badgeActions.setSaveSearchTags}
                existingCollections={props.existingSavedCollections}
                onSubmit={badgeActions.handleSaveSearchSubmit}
                onCancel={() => {
                  badgeActions.setSavingSearch(false);
                  restoreFocus(() => saveSearchBtnRef.current);
                }}
              />
            )}

            <ResultsFacetToolbar
              filterInput={filterInput}
              onFilterInputChange={setFilterInput}
              filterInputRef={filterInputRef}
              isFiltering={filters.isFiltering}
              isAnyFilterActive={isAnyFilterActive}
              onClearAllFilters={() => {
                setNewOnly(false);
                badgeActions.handleClearAllFilters();
              }}
              exclusions={parsedFilter.exclusions}
              facets={facets}
              onFacetsChange={setFacets}
              activeFacetCount={activeFacetCount}
              facetCounts={filtered.facetCounts}
              showVideoFacetGroups={showVideoFacetGroups}
              showTvFacets={filtered.hasTvResults}
              availableSeasons={filtered.availableSeasons}
              availableAudio={filtered.availableAudio}
              availableLanguages={filtered.availableLanguages}
              availableAudioFlags={filtered.availableAudioFlags}
              availableEditions={filtered.availableEditions}
              availableReleaseGroups={filtered.availableReleaseGroups}
              hasTrackerTypes={filtered.hasTrackerTypes}
              hasFreeleech={filtered.hasFreeleech}
              availableYears={filtered.availableYears}
              hasClientData={Boolean(
                (props.sentKeys && props.sentKeys.size > 0) ||
                (liveInfoHashes && liveInfoHashes.size > 0)
              )}
              hiddenInResultsCount={filtered.hiddenInResultsCount}
              onRestoreHidden={props.onRestoreHidden}
              onBlockReleaseGroup={props.onBlockReleaseGroup}
            />

            {filtered.tvSeasonCoverage && (
              <TvEpisodeCoverageMatrix
                coverage={filtered.tvSeasonCoverage}
                facets={facets}
                onFacetsChange={setFacets}
                onStageMissingEpisodes={handleStageMissingEpisodes}
              />
            )}
          </div>
        </CardHeader>

        <CardContent className="p-0 sm:p-2 sm:pt-0">
          {isMobile && sortedResults.length > 0 && (
            <MobileSortBar
              allVisibleSelected={selection.allVisibleSelected}
              someVisibleSelected={selection.someVisibleSelected}
              onToggleSelectAll={selection.handleToggleSelectAll}
              sortField={sortField}
              sortDirection={sortDirection}
              onSortSelect={filters.handleSortSelect}
              qualityPreset={qualityPreset}
              onQualityPresetChange={props.onQualityPresetChange}
              rowDensity={rowDensity}
              onToggleRowDensity={toggleRowDensity}
            />
          )}

          {sortedResults.length === 0 ? (
            <EmptyFilterState
              totalUnfilteredCount={results.length}
              filterText={filterInput}
              selectedIndexerCount={selectedIndexerFilters.length}
              hasFacetFilters={activeFacetCount > 0}
              onClearTextFilter={() => {
                setFilterInput("");
                restoreFocus(() => filterInputRef.current);
              }}
              onClearFacetFilters={() => {
                setFacets(DEFAULT_FACET_FILTERS);
                restoreFocus(() => filterInputRef.current);
              }}
              onClearIndexerFilters={() => {
                onClearIndexerFilters();
                restoreFocus(() => filterInputRef.current);
              }}
              onClearAllFilters={badgeActions.handleClearAllFilters}
            />
          ) : (
            <ResultsVirtuosoView
              isMobile={isMobile}
              sortedResults={sortedResults}
              rowKeys={rowKeys}
              activeRowIndex={activeRowIndex}
              onRowActivate={setActiveRowIndex}
              selectedKeys={selection.selectedKeys}
              allVisibleSelected={selection.allVisibleSelected}
              someVisibleSelected={selection.someVisibleSelected}
              onToggleSelectAll={selection.handleToggleSelectAll}
              onToggleRowSelect={selection.handleToggleRowSelect}
              sortField={sortField}
              sortDirection={sortDirection}
              onSort={filters.handleSort}
              copiedAction={overlays.copiedAction}
              onRowCopy={overlays.handleRowCopy}
              searchQuery={searchQuery}
              deferredFilter={deferredFilter}
              savedKeys={props.savedKeys}
              onToggleSave={props.onToggleSave}
              onInspectDetails={overlays.handleInspectDetails}
              onSendToClient={props.onSendToClient}
              activeClientName={props.activeClientName}
              sendingKeys={props.sendingKeys}
              sentKeys={props.sentKeys}
              liveStatusByHash={props.liveStatusByHash}
              liveBadgeByHash={props.liveBadgeByHash}
              rowDensity={rowDensity}
              onBadgeClick={badgeActions.handleBadgeClick}
              onReleaseGroupClick={badgeActions.handleReleaseGroupClick}
              onBlockReleaseGroup={props.onBlockReleaseGroup}
              onIndexerClick={badgeActions.handleIndexerClick}
              onHideResult={props.onHideResult}
              unseenKeys={props.unseenKeys}
              activeQualityProfile={filtered.activeQualityProfile}
              tableVirtuosoRef={tableVirtuosoRef}
            />
          )}

          <BulkActionBar
            selectedVisibleResults={selectedVisibleResults}
            batchSending={props.batchSending ?? false}
            activeClientName={props.activeClientName}
            downloadRouting={props.downloadRouting}
            compareBtnRef={compareBtnRef}
            onBulkSendToClient={
              onBulkSendToClient ? handleBulkSendToClient : undefined
            }
            onOpenCompare={() => overlays.setShowCompareModal(true)}
            onBulkCopyMagnets={props.onBulkCopyMagnets}
            onExportMagnetsTxt={props.onExportMagnetsTxt}
            onSaveMany={props.onSaveMany}
            onHideMany={props.onHideMany}
            onClearSelection={selection.handleClearSelection}
            announcePolite={announcePolite}
          />
        </CardContent>
      </Card>

      <ResultsOverlays
        inspectedResult={overlays.inspectedResult}
        onCloseDetails={() => overlays.setInspectedResult(null)}
        drawerRestoreEl={overlays.drawerRestoreEl}
        showCompareModal={overlays.showCompareModal}
        onCloseCompare={() => overlays.setShowCompareModal(false)}
        selectedVisibleResults={selectedVisibleResults}
        compareRestoreEl={[compareBtnRef, filterInputRef, shortcutsBtnRef]}
        showShortcutsModal={overlays.showShortcutsModal}
        onCloseShortcuts={() => overlays.setShowShortcutsModal(false)}
        shortcutsRestoreEl={overlays.shortcutsRestoreEl}
        singleKeyShortcutsEnabled={overlays.singleKeyShortcutsEnabled}
        onToggleSingleKeyShortcuts={() =>
          overlays.setSingleKeyShortcutsEnabled((p) => !p)
        }
        onCopy={onCopy}
        savedKeys={props.savedKeys}
        onToggleSave={props.onToggleSave}
        onSendToClient={props.onSendToClient}
        activeClientName={props.activeClientName}
        downloadRouting={props.downloadRouting}
        sendingKeys={props.sendingKeys}
        sentKeys={props.sentKeys}
        liveStatusByHash={props.liveStatusByHash}
        liveBadgeByHash={props.liveBadgeByHash}
        onPivotMediaSearch={props.onPivotMediaSearch}
        onFilterReleaseGroup={badgeActions.handleFilterReleaseGroup}
        activeQualityProfile={filtered.activeQualityProfile}
        onRemoveCompareItem={(key) => deselectResults(new Set([key]))}
      />
    </section>
  );
});
