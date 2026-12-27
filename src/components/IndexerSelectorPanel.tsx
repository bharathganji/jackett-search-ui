import { useCallback, useMemo, useRef, useState } from "react";

import { Loader2, Play, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { SearchInput } from "@/components/ui/search-input";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import { useIndexerBatchTest } from "@/hooks/useIndexerBatchTest";
import type { IndexerProfile } from "@/hooks/useIndexerProfiles";
import type { IndexerHealthOverride } from "@/hooks/useIndexers";
import {
  CAPABILITY_FILTER_OPTIONS,
  type CapabilityFilterKey,
  indexerMatchesCapability,
} from "@/lib/indexerCapabilities";

import type {
  Indexer,
  IndexerSelectionState,
  IndexerTestResponse,
} from "../types/indexer";
import { IndexerCategoryPills } from "./indexers/IndexerCategoryPills";
import { IndexerListGrid } from "./indexers/IndexerListGrid";
import { IndexerMetadataFilterBar } from "./indexers/IndexerMetadataFilterBar";
import { SavedProfilesManager } from "./indexers/SavedProfilesManager";
import {
  type IndexerHealthFilter,
  getIndexerGroups,
  getIndexerHealthBucket,
  sortGroups,
} from "./indexers/indexerUtils";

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

function formatTrackerTypeLabel(type: string): string {
  if (!type) return type;
  return type.charAt(0).toUpperCase() + type.slice(1);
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
  const [searchFilter, setSearchFilter] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState<string | null>(null);
  const [selectedCapability, setSelectedCapability] =
    useState<CapabilityFilterKey | null>(null);
  const [selectedHealth, setSelectedHealth] =
    useState<IndexerHealthFilter | null>(null);

  const filterInputRef = useRef<HTMLInputElement | null>(null);
  const testFilteredBtnRef = useRef<HTMLButtonElement | null>(null);
  const selectionStateRef = useRef(selectionState);
  selectionStateRef.current = selectionState;
  const { scheduleFocus } = useFocusRestoration();

  const {
    testStates,
    batchState,
    batchActiveIds,
    testSingleIndexer,
    runBatchTest,
    cancelBatchTest,
  } = useIndexerBatchTest({ onIndexerTested });

  const categoryGroups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const indexer of indexers) {
      for (const group of getIndexerGroups(indexer)) {
        counts.set(group, (counts.get(group) ?? 0) + 1);
      }
    }
    return sortGroups(counts.keys()).map((group) => ({
      group,
      count: counts.get(group) ?? 0,
    }));
  }, [indexers]);

  const tagCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const indexer of indexers) {
      for (const rawTag of indexer.tags ?? []) {
        const tag = rawTag.trim();
        if (tag) counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts, ([tag, count]) => ({ tag, count })).sort(
      (a, b) => b.count - a.count || a.tag.localeCompare(b.tag)
    );
  }, [indexers]);

  const typeOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const indexer of indexers) {
      const normalized = indexer.type?.trim().toLowerCase();
      if (normalized) counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
    }
    return Array.from(counts, ([value, count]) => ({
      value,
      label: formatTrackerTypeLabel(value),
      count,
    })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [indexers]);

  const languageOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const indexer of indexers) {
      const normalized = indexer.language?.trim();
      if (normalized) counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
    }
    return Array.from(counts, ([value, count]) => ({ value, count })).sort(
      (a, b) => b.count - a.count || a.value.localeCompare(b.value)
    );
  }, [indexers]);

  const capabilityOptions = useMemo(
    () =>
      CAPABILITY_FILTER_OPTIONS.map((opt) => ({
        value: opt.key,
        label: opt.label,
        count: indexers.filter((idx) => indexerMatchesCapability(idx, opt.key))
          .length,
      })).filter((opt) => opt.count > 0),
    [indexers]
  );

  const baselineHealth = useMemo(() => {
    const counts: Record<IndexerHealthFilter, number> = {
      healthy: 0,
      error: 0,
      cooldown: 0,
      probing: 0,
    };
    let totalWithHealth = 0;
    const byId = new Map<
      string,
      { indexer: Indexer; bucket: IndexerHealthFilter | null }
    >();
    for (const indexer of indexers) {
      const bucket = getIndexerHealthBucket(indexer, undefined);
      byId.set(indexer.id, { indexer, bucket });
      if (bucket) {
        counts[bucket] += 1;
        totalWithHealth += 1;
      }
    }
    return { counts, totalWithHealth, byId };
  }, [indexers]);

  const healthCounts = useMemo(() => {
    const overrideEntries = healthOverrides
      ? Object.entries(healthOverrides)
      : [];
    if (overrideEntries.length === 0)
      return {
        counts: baselineHealth.counts,
        totalWithHealth: baselineHealth.totalWithHealth,
      };
    const counts: Record<IndexerHealthFilter, number> = {
      ...baselineHealth.counts,
    };
    let totalWithHealth = baselineHealth.totalWithHealth;
    for (const [id, override] of overrideEntries) {
      const base = baselineHealth.byId.get(id);
      if (!base) continue;
      const nextBucket = getIndexerHealthBucket(base.indexer, override);
      if (nextBucket === base.bucket) continue;
      if (base.bucket) {
        counts[base.bucket] -= 1;
        totalWithHealth -= 1;
      }
      if (nextBucket) {
        counts[nextBucket] += 1;
        totalWithHealth += 1;
      }
    }
    return { counts, totalWithHealth };
  }, [baselineHealth, healthOverrides]);

  const isFiltered =
    searchFilter.trim().length > 0 ||
    selectedCategory !== null ||
    selectedTag !== null ||
    selectedType !== null ||
    selectedLanguage !== null ||
    selectedCapability !== null ||
    selectedHealth !== null;

  const baseFilteredIndexers = useMemo(() => {
    const query = searchFilter.trim().toLowerCase();
    return indexers.filter((indexer) => {
      const displayName = (indexer.name || "").toLowerCase();
      const matchesText =
        !query ||
        indexer.id.toLowerCase().includes(query) ||
        displayName.includes(query);
      const matchesCategory =
        !selectedCategory ||
        getIndexerGroups(indexer).includes(selectedCategory);
      const matchesTag =
        !selectedTag ||
        Boolean(
          indexer.tags?.some(
            (t) => t.trim().toLowerCase() === selectedTag.toLowerCase()
          )
        );
      const matchesType =
        !selectedType ||
        indexer.type?.trim().toLowerCase() === selectedType.toLowerCase();
      const matchesLanguage =
        !selectedLanguage || indexer.language?.trim() === selectedLanguage;
      const matchesCapability =
        !selectedCapability ||
        indexerMatchesCapability(indexer, selectedCapability);
      return (
        matchesText &&
        matchesCategory &&
        matchesTag &&
        matchesType &&
        matchesLanguage &&
        matchesCapability
      );
    });
  }, [
    indexers,
    searchFilter,
    selectedCapability,
    selectedCategory,
    selectedLanguage,
    selectedTag,
    selectedType,
  ]);

  const filteredIndexers = useMemo(() => {
    if (!selectedHealth) return baseFilteredIndexers;
    return baseFilteredIndexers.filter(
      (indexer) =>
        getIndexerHealthBucket(indexer, healthOverrides?.[indexer.id]) ===
        selectedHealth
    );
  }, [baseFilteredIndexers, healthOverrides, selectedHealth]);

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
    const newSelected = isFiltered
      ? Array.from(
          new Set([
            ...selectionState.selectedIndexers,
            ...filteredIndexers.map((i) => i.id),
          ])
        )
      : indexers.map((i) => i.id);

    onSelectionChange({
      ...selectionState,
      selectedIndexers: newSelected,
    });
  };

  const handleSelectNone = () => {
    let newSelected: string[] = [];
    if (isFiltered) {
      const filteredIds = new Set(filteredIndexers.map((i) => i.id));
      newSelected = selectionState.selectedIndexers.filter(
        (id) => !filteredIds.has(id)
      );
    }

    onSelectionChange({
      ...selectionState,
      selectedIndexers: newSelected,
      searchMode: newSelected.length === 0 ? "all" : selectionState.searchMode,
    });
  };

  const handleClearFilters = () => {
    setSearchFilter("");
    setSelectedCategory(null);
    setSelectedTag(null);
    setSelectedType(null);
    setSelectedLanguage(null);
    setSelectedCapability(null);
    setSelectedHealth(null);
    scheduleFocus(filterInputRef);
  };

  const handleBatchTest = useCallback(() => {
    void runBatchTest(filteredIndexers);
  }, [filteredIndexers, runBatchTest]);

  const isBatchRunning = batchState.status === "running";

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

        {/* Search and Controls */}
        <div className="flex flex-col sm:flex-row gap-3">
          <SearchInput
            ref={filterInputRef}
            label="Filter indexers"
            placeholder="Filter indexers..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            onClear={() => {
              setSearchFilter("");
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
              onClick={handleSelectAll}
              className="min-h-[44px] px-4 bg-secondary/50 border border-control-border hover:border-control-border-primary hover:bg-primary/5 rounded-full transition-all font-semibold text-xs shadow-sm focus-visible:ring-2 focus-visible:ring-primary"
            >
              {isFiltered
                ? `Select Filtered (${filteredIndexers.length})`
                : "All"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSelectNone}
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
              ariaDisabled={filteredIndexers.length === 0}
              onClick={() => void handleBatchTest()}
              className="min-h-[44px] px-4 border-control-border-primary bg-background hover:bg-primary/10 text-primary rounded-full transition-all font-semibold text-xs shadow-sm inline-flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-primary"
            >
              {isBatchRunning ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Test Filtered ({filteredIndexers.length})</span>
            </Button>
          </div>
        </div>

        <IndexerCategoryPills
          categoryGroups={categoryGroups}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
        />

        {tagCounts.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Filter by Jackett tag:
            </span>
            <div
              role="group"
              aria-label="Filter indexers by Jackett tag"
              className="flex flex-wrap gap-1.5"
            >
              <button
                type="button"
                aria-pressed={selectedTag === null}
                onClick={() => setSelectedTag(null)}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  selectedTag === null
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : "bg-secondary/40 text-foreground/80 border-control-border hover:border-control-border-primary hover:bg-primary/5"
                }`}
              >
                All Tags
              </button>
              {tagCounts.map(({ tag, count }) => {
                const active = selectedTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedTag(active ? null : tag)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      active
                        ? "bg-primary text-primary-foreground border-primary shadow-sm"
                        : "bg-secondary/40 text-foreground/80 border-control-border hover:border-control-border-primary hover:bg-primary/5"
                    }`}
                  >
                    {tag} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <IndexerMetadataFilterBar
          typeOptions={typeOptions}
          languageOptions={languageOptions}
          capabilityOptions={capabilityOptions}
          healthCounts={healthCounts.counts}
          totalWithHealth={healthCounts.totalWithHealth}
          selectedType={selectedType}
          selectedLanguage={selectedLanguage}
          selectedCapability={selectedCapability}
          selectedHealth={selectedHealth}
          isFiltered={isFiltered}
          onSelectType={setSelectedType}
          onSelectLanguage={setSelectedLanguage}
          onSelectCapability={setSelectedCapability}
          onSelectHealth={setSelectedHealth}
          onClearFilters={handleClearFilters}
          batchState={batchState}
          onCancelBatchTest={cancelBatchTest}
          testFilteredBtnRef={testFilteredBtnRef}
          filterInputRef={filterInputRef}
        />

        <IndexerListGrid
          filteredIndexers={filteredIndexers}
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
