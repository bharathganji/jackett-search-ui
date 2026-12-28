import {
  type RefObject,
  Suspense,
  lazy,
  useEffect,
  useId,
  useMemo,
} from "react";

import { CardHeader } from "@/components/ui/card";
import type { useControlledResultsFilters } from "@/hooks/useControlledResultsFilters";
import type { useFilteredResults } from "@/hooks/useFilteredResults";
import type { useResultsBadgeActions } from "@/hooks/useResultsBadgeActions";
import type { JackettSearchResult, QualityPresetId } from "@/types/search";

import { ResultsFacetToolbar } from "./ResultsFacetToolbar";
import { ResultsToolbarHeader } from "./ResultsToolbarHeader";
import type {
  ResultsDownloadsGroup,
  ResultsQualityAndRulesGroup,
  ResultsSavedAndExportGroup,
} from "./types";

const SaveSearchForm = lazy(() =>
  import("./SaveSearchForm").then((m) => ({
    default: m.SaveSearchForm,
  }))
);

const loadTvEpisodeCoverageSection = () =>
  import("./TvEpisodeCoverageSection").then((m) => ({
    default: m.TvEpisodeCoverageSection,
  }));

const TvEpisodeCoverageSection = lazy(loadTvEpisodeCoverageSection);

export interface ResultsTableHeaderSectionProps {
  headingId: string;
  resultsCount: number;
  isStreaming?: boolean | undefined;
  selectedIndexerFilterCount: number;
  hasPublishDates: boolean;
  isAnyFilterActive: boolean;
  activeFacetCount: number;
  hasActiveReleaseRules: boolean;
  bypassReleaseRules: boolean;
  qualityPreset: QualityPresetId;
  activeNewOnly: boolean;
  exclusions: string[];
  showVideoFacetGroups: boolean;
  liveInfoHashes: Set<string> | undefined;
  filters: ReturnType<typeof useControlledResultsFilters>;
  filtered: ReturnType<typeof useFilteredResults>;
  badgeActions: ReturnType<typeof useResultsBadgeActions>;
  filterInputRef: RefObject<HTMLInputElement | null>;
  saveSearchBtnRef: RefObject<HTMLButtonElement | null>;
  shortcutsBtnRef: RefObject<HTMLButtonElement | null>;
  onOpenShortcuts: () => void;
  onStageMissingEpisodes: (items: JackettSearchResult[]) => void;
  groupByQuality?: boolean | undefined;
  onToggleGroupByQuality?: (() => void) | undefined;
  qualityAndRules?: ResultsQualityAndRulesGroup | undefined;
  savedAndExport?: ResultsSavedAndExportGroup | undefined;
  downloads?: ResultsDownloadsGroup | undefined;
}

export function ResultsTableHeaderSection({
  headingId,
  resultsCount,
  isStreaming = false,
  selectedIndexerFilterCount,
  hasPublishDates,
  isAnyFilterActive,
  activeFacetCount,
  hasActiveReleaseRules,
  bypassReleaseRules,
  qualityPreset,
  activeNewOnly,
  exclusions,
  showVideoFacetGroups,
  liveInfoHashes,
  filters,
  filtered,
  badgeActions,
  filterInputRef,
  saveSearchBtnRef,
  shortcutsBtnRef,
  onOpenShortcuts,
  onStageMissingEpisodes,
  groupByQuality,
  onToggleGroupByQuality,
  qualityAndRules,
  savedAndExport,
  downloads,
}: ResultsTableHeaderSectionProps) {
  const saveSearchFormId = useId();
  const isFilteringCombined = filters.isFiltering || filtered.isFuzzyLoading;

  useEffect(() => {
    if (filtered.hasTvResults) {
      void loadTvEpisodeCoverageSection();
    }
  }, [filtered.hasTvResults]);
  const hasClientData = Boolean(
    (downloads?.sentKeys && downloads.sentKeys.size > 0) ||
    (liveInfoHashes && liveInfoHashes.size > 0)
  );

  const facetFilterState = useMemo(
    () => ({
      filterInput: filters.filterInput,
      onFilterInputChange: filters.setFilterInput,
      filterInputRef,
      isFiltering: isFilteringCombined,
      isAnyFilterActive,
      onClearAllFilters: badgeActions.handleClearAllFilters,
      exclusions,
    }),
    [
      badgeActions.handleClearAllFilters,
      exclusions,
      filterInputRef,
      filters.filterInput,
      filters.setFilterInput,
      isAnyFilterActive,
      isFilteringCombined,
    ]
  );

  const facetSelection = useMemo(
    () => ({
      facets: filters.facets,
      onFacetsChange: filters.setFacets,
      activeFacetCount,
      facetCounts: filtered.facetCounts,
    }),
    [activeFacetCount, filtered.facetCounts, filters.facets, filters.setFacets]
  );

  const facetAvailableOptions = useMemo(
    () => ({
      showVideoFacetGroups,
      showTvFacets: filtered.hasTvResults,
      availableSeasons: filtered.availableSeasons,
      availableAudio: filtered.availableAudio,
      availableLanguages: filtered.availableLanguages,
      availableAudioFlags: filtered.availableAudioFlags,
      availableEditions: filtered.availableEditions,
      availableReleaseGroups: filtered.availableReleaseGroups,
      contextualFacets: {
        musicFormats: filtered.availableMusicFormats,
        musicMedia: filtered.availableMusicMedia,
        bookFormats: filtered.availableBookFormats,
        genres: filtered.availableGenres,
        tags: filtered.availableTags,
      },
      hasTrackerTypes: filtered.hasTrackerTypes,
      hasFreeleech: filtered.hasFreeleech,
      availableYears: filtered.availableYears,
      hasClientData,
    }),
    [
      filtered.availableAudio,
      filtered.availableAudioFlags,
      filtered.availableBookFormats,
      filtered.availableEditions,
      filtered.availableGenres,
      filtered.availableLanguages,
      filtered.availableMusicFormats,
      filtered.availableMusicMedia,
      filtered.availableReleaseGroups,
      filtered.availableSeasons,
      filtered.availableTags,
      filtered.availableYears,
      filtered.hasFreeleech,
      filtered.hasTrackerTypes,
      filtered.hasTvResults,
      hasClientData,
      showVideoFacetGroups,
    ]
  );

  const facetVisibility = useMemo(
    () => ({
      hiddenInResultsCount: filtered.hiddenInResultsCount,
      onRestoreHidden: qualityAndRules?.onRestoreHidden,
      onBlockReleaseGroup: qualityAndRules?.onBlockReleaseGroup,
    }),
    [
      filtered.hiddenInResultsCount,
      qualityAndRules?.onBlockReleaseGroup,
      qualityAndRules?.onRestoreHidden,
    ]
  );

  return (
    <CardHeader className="p-3 sm:p-5 sm:pb-4 border-b border-border/30">
      <div className="flex flex-col gap-3 sm:gap-3.5">
        <ResultsToolbarHeader
          headingId={headingId}
          isAnyFilterActive={isAnyFilterActive}
          totalResults={filtered.totalResults}
          unfilteredCount={resultsCount}
          isMobile={badgeActions.isMobile}
          sortField={filters.sortField}
          sortDirection={filters.sortDirection}
          hasPublishDates={hasPublishDates}
          selectedIndexerFilterCount={selectedIndexerFilterCount}
          hasSaveSearch={Boolean(savedAndExport?.onSaveSearch)}
          savingSearch={badgeActions.savingSearch}
          saveSearchFormId={saveSearchFormId}
          searchSaved={badgeActions.searchSaved}
          saveSearchBtnRef={saveSearchBtnRef}
          onToggleSaveSearchForm={badgeActions.handleToggleSaveSearchForm}
          hasCopySearchLink={Boolean(savedAndExport?.onCopySearchLink)}
          linkCopied={badgeActions.linkCopied}
          onCopySearchLink={badgeActions.handleCopyLinkClick}
          shortcutsBtnRef={shortcutsBtnRef}
          onOpenShortcuts={onOpenShortcuts}
          onSort={filters.handleSort}
          qualityPreset={qualityPreset}
          onQualityPresetChange={qualityAndRules?.onQualityPresetChange}
          qualityProfiles={qualityAndRules?.qualityProfiles}
          onOpenStudio={qualityAndRules?.onOpenStudio}
          hasActiveReleaseRules={hasActiveReleaseRules}
          bypassReleaseRules={bypassReleaseRules}
          blockedByRulesCount={filtered.blockedByRulesCount}
          onToggleBypassReleaseRules={
            qualityAndRules?.onToggleBypassReleaseRules
          }
          hasSavedSearchBaseline={Boolean(
            savedAndExport?.hasSavedSearchBaseline
          )}
          canMarkSavedSearchSeen={savedAndExport?.canMarkSavedSearchSeen}
          unseenCount={savedAndExport?.unseenKeys?.size ?? 0}
          newOnly={activeNewOnly}
          onToggleNewOnly={badgeActions.handleToggleNewOnly}
          onMarkSavedSearchSeen={badgeActions.handleMarkSavedSearchSeen}
          rowDensity={badgeActions.rowDensity}
          onToggleRowDensity={badgeActions.toggleRowDensity}
          groupByQuality={groupByQuality}
          onToggleGroupByQuality={onToggleGroupByQuality}
        />

        {badgeActions.savingSearch && savedAndExport?.onSaveSearch && (
          <Suspense fallback={null}>
            <SaveSearchForm
              id={saveSearchFormId}
              saveSearchName={badgeActions.saveSearchName}
              onChangeName={badgeActions.setSaveSearchName}
              saveSearchCollection={badgeActions.saveSearchCollection}
              onChangeCollection={badgeActions.setSaveSearchCollection}
              saveSearchTags={badgeActions.saveSearchTags}
              onChangeTags={badgeActions.setSaveSearchTags}
              existingCollections={savedAndExport.existingSavedCollections}
              onSubmit={badgeActions.handleSaveSearchSubmit}
              onCancel={badgeActions.handleCancelSaveSearch}
            />
          </Suspense>
        )}

        <ResultsFacetToolbar
          filterState={facetFilterState}
          facetSelection={facetSelection}
          availableOptions={facetAvailableOptions}
          visibility={facetVisibility}
        />

        {filtered.hasTvResults && (
          <Suspense fallback={null}>
            <TvEpisodeCoverageSection
              results={filtered.baseForFacets}
              activeQualityProfile={filtered.activeQualityProfile}
              liveQueueTorrents={downloads?.liveQueueTorrents}
              liveInfoHashes={liveInfoHashes}
              facets={filters.facets}
              onFacetsChange={filters.setFacets}
              onStageMissingEpisodes={onStageMissingEpisodes}
              isStreaming={isStreaming}
            />
          </Suspense>
        )}
      </div>
    </CardHeader>
  );
}
