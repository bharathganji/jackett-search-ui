import { type RefObject, useCallback, useRef } from "react";

import { Loader2, Play, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { SearchInput } from "@/components/ui/search-input";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import { useIndexerBatchTest } from "@/hooks/useIndexerBatchTest";
import type { IndexerProfile } from "@/hooks/useIndexerProfiles";
import type { IndexerHealthOverride } from "@/hooks/useIndexers";

import type {
  Indexer,
  IndexerSelectionState,
  IndexerTestResponse,
} from "../types/indexer";
import { IndexerCategoryPills } from "./indexers/IndexerCategoryPills";
import { IndexerListGrid } from "./indexers/IndexerListGrid";
import { IndexerMetadataFilterBar } from "./indexers/IndexerMetadataFilterBar";
import { IndexerTagFilterBar } from "./indexers/IndexerTagFilterBar";
import { SavedProfilesManager } from "./indexers/SavedProfilesManager";
import { useIndexerSelectorFilters } from "./indexers/useIndexerSelectorFilters";

export interface IndexerSelectorPanelProps {
  indexers: Indexer[];
  healthOverrides?: Record<string, IndexerHealthOverride> | undefined;
  selectionState: IndexerSelectionState;
  onSelectionChange: (state: IndexerSelectionState) => void;
  profiles: IndexerProfile[];
  onApplyProfile: (profile: IndexerProfile) => void;
  onRenameProfile?: ((id: string, name: string) => boolean) | undefined;
  onDeleteProfile?: ((id: string) => void) | undefined;
  onIndexerTested?: ((result: IndexerTestResponse) => void) | undefined;
}

interface SearchControlsRowProps {
  filterInputRef: RefObject<HTMLInputElement | null>;
  testFilteredBtnRef: RefObject<HTMLButtonElement | null>;
  searchFilter: string;
  onSearchFilterChange: (value: string) => void;
  isFiltered: boolean;
  filteredCount: number;
  isBatchRunning: boolean;
  onSelectAll: () => void;
  onSelectNone: () => void;
  onBatchTest: () => void;
}

function IndexerSearchControlsRow({
  filterInputRef,
  testFilteredBtnRef,
  searchFilter,
  onSearchFilterChange,
  isFiltered,
  filteredCount,
  isBatchRunning,
  onSelectAll,
  onSelectNone,
  onBatchTest,
}: SearchControlsRowProps) {
  return (
    <div className="flex flex-col sm:flex-row gap-3">
      <SearchInput
        ref={filterInputRef}
        label="Filter indexers"
        placeholder="Filter indexers..."
        value={searchFilter}
        onChange={(e) => onSearchFilterChange(e.target.value)}
        onClear={() => {
          onSearchFilterChange("");
          filterInputRef.current?.focus();
        }}
        clearLabel="Clear indexer filter"
        className="flex-1"
        leadingIcon={<Search className="h-4 w-4" />}
        inputClassName="min-h-[44px] pl-10 pr-10 bg-secondary/30 border border-control-border focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline focus-visible:outline-2 focus-visible:outline-transparent transition-all rounded-full shadow-sm"
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onSelectAll}
          className="min-h-[44px] px-4 bg-secondary/50 border border-control-border hover:border-control-border-primary hover:bg-primary/5 rounded-full transition-all font-semibold text-xs shadow-sm focus-visible:ring-2 focus-visible:ring-primary"
        >
          {isFiltered ? `Select Filtered (${filteredCount})` : "All"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onSelectNone}
          className="min-h-[44px] px-4 bg-secondary/50 border border-control-border hover:border-control-border-primary hover:bg-primary/5 rounded-full transition-all font-semibold text-xs shadow-sm focus-visible:ring-2 focus-visible:ring-primary"
        >
          {isFiltered ? "Deselect Filtered" : "None"}
        </Button>
        <Button
          ref={testFilteredBtnRef}
          type="button"
          variant="outline"
          size="sm"
          pending={isBatchRunning}
          ariaDisabled={filteredCount === 0}
          onClick={onBatchTest}
          className="min-h-[44px] px-4 border-control-border-primary bg-background hover:bg-primary/10 text-primary rounded-full transition-all font-semibold text-xs shadow-sm inline-flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-primary"
        >
          {isBatchRunning ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>Test Filtered ({filteredCount})</span>
        </Button>
      </div>
    </div>
  );
}

function IndexerFilterBarsSection({
  filters,
  onClearFilters,
  batchState,
  onCancelBatchTest,
  testFilteredBtnRef,
  filterInputRef,
}: {
  filters: ReturnType<typeof useIndexerSelectorFilters>;
  onClearFilters: () => void;
  batchState: ReturnType<typeof useIndexerHealthTests>["batchState"];
  onCancelBatchTest: () => void;
  testFilteredBtnRef: RefObject<HTMLButtonElement | null>;
  filterInputRef: RefObject<HTMLInputElement | null>;
}) {
  return (
    <>
      <IndexerCategoryPills
        categoryGroups={filters.categoryGroups}
        selectedCategory={filters.selectedCategory}
        onSelectCategory={filters.setSelectedCategory}
      />

      <IndexerTagFilterBar
        tagCounts={filters.tagCounts}
        selectedTag={filters.selectedTag}
        onSelectTag={filters.setSelectedTag}
      />

      <IndexerMetadataFilterBar
        typeOptions={filters.typeOptions}
        languageOptions={filters.languageOptions}
        capabilityOptions={filters.capabilityOptions}
        healthCounts={filters.healthCounts.counts}
        totalWithHealth={filters.healthCounts.totalWithHealth}
        selectedType={filters.selectedType}
        selectedLanguage={filters.selectedLanguage}
        selectedCapability={filters.selectedCapability}
        selectedHealth={filters.selectedHealth}
        isFiltered={filters.isFiltered}
        onSelectType={filters.setSelectedType}
        onSelectLanguage={filters.setSelectedLanguage}
        onSelectCapability={filters.setSelectedCapability}
        onSelectHealth={filters.setSelectedHealth}
        onClearFilters={onClearFilters}
        batchState={batchState}
        onCancelBatchTest={onCancelBatchTest}
        testFilteredBtnRef={testFilteredBtnRef}
        filterInputRef={filterInputRef}
      />
    </>
  );
}

export function IndexerSelectorPanel({
  indexers,
  healthOverrides,
  selectionState,
  onSelectionChange,
  profiles,
  onApplyProfile,
  onRenameProfile,
  onDeleteProfile,
  onIndexerTested,
}: IndexerSelectorPanelProps) {
  const filterInputRef = useRef<HTMLInputElement | null>(null);
  const testFilteredBtnRef = useRef<HTMLButtonElement | null>(null);
  const selectionStateRef = useRef(selectionState);
  selectionStateRef.current = selectionState;
  const { scheduleFocus } = useFocusRestoration();

  const filters = useIndexerSelectorFilters(indexers, healthOverrides);
  const {
    testStates,
    batchState,
    batchActiveIds,
    testSingleIndexer,
    runBatchTest,
    cancelBatchTest,
  } = useIndexerBatchTest({ onIndexerTested });

  const handleIndexerToggle = useCallback(
    (indexerId: string) => {
      const current = selectionStateRef.current;
      const isSelected = current.selectedIndexers.includes(indexerId);
      const newSelected = isSelected
        ? current.selectedIndexers.filter((id) => id !== indexerId)
        : [...current.selectedIndexers, indexerId];

      onSelectionChange({
        ...current,
        selectedIndexers: newSelected,
        searchMode: newSelected.length === 0 ? "all" : current.searchMode,
      });
    },
    [onSelectionChange]
  );

  const handleSelectAll = () => {
    const newSelected = filters.isFiltered
      ? Array.from(
          new Set([
            ...selectionState.selectedIndexers,
            ...filters.filteredIndexers.map((i) => i.id),
          ])
        )
      : indexers.map((i) => i.id);

    onSelectionChange({
      ...selectionState,
      selectedIndexers: newSelected,
    });
  };

  const handleSelectNone = () => {
    const filteredIds = new Set(filters.filteredIndexers.map((i) => i.id));
    const newSelected = filters.isFiltered
      ? selectionState.selectedIndexers.filter((id) => !filteredIds.has(id))
      : [];

    onSelectionChange({
      ...selectionState,
      selectedIndexers: newSelected,
      searchMode: newSelected.length === 0 ? "all" : selectionState.searchMode,
    });
  };

  const handleClearFilters = () => {
    filters.clearFilters();
    scheduleFocus(filterInputRef);
  };

  const handleBatchTest = useCallback(() => {
    void runBatchTest(filters.filteredIndexers);
  }, [filters.filteredIndexers, runBatchTest]);

  return (
    <CardContent className="pt-6">
      <div className="space-y-4">
        <SavedProfilesManager
          profiles={profiles}
          filterInputRef={filterInputRef}
          onApplyProfile={onApplyProfile}
          onRenameProfile={onRenameProfile}
          onDeleteProfile={onDeleteProfile}
        />

        <IndexerSearchControlsRow
          filterInputRef={filterInputRef}
          testFilteredBtnRef={testFilteredBtnRef}
          searchFilter={filters.searchFilter}
          onSearchFilterChange={filters.setSearchFilter}
          isFiltered={filters.isFiltered}
          filteredCount={filters.filteredIndexers.length}
          isBatchRunning={batchState.status === "running"}
          onSelectAll={handleSelectAll}
          onSelectNone={handleSelectNone}
          onBatchTest={handleBatchTest}
        />

        <IndexerFilterBarsSection
          filters={filters}
          onClearFilters={handleClearFilters}
          batchState={batchState}
          onCancelBatchTest={cancelBatchTest}
          testFilteredBtnRef={testFilteredBtnRef}
          filterInputRef={filterInputRef}
        />

        <IndexerListGrid
          filteredIndexers={filters.filteredIndexers}
          selectedIndexers={selectionState.selectedIndexers}
          healthOverrides={healthOverrides}
          testStates={testStates}
          batchActiveIds={batchActiveIds}
          onToggleIndexer={handleIndexerToggle}
          onTestIndexer={testSingleIndexer}
          onIndexerTested={onIndexerTested}
        />
      </div>
    </CardContent>
  );
}
