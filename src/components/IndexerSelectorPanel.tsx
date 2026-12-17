import { useMemo, useRef, useState } from "react";

import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { SearchInput } from "@/components/ui/search-input";
import type { IndexerProfile } from "@/hooks/useIndexerProfiles";

import type { Indexer, IndexerSelectionState } from "../types/indexer";
import { IndexerCategoryPills } from "./indexers/IndexerCategoryPills";
import { IndexerListGrid } from "./indexers/IndexerListGrid";
import { SavedProfilesManager } from "./indexers/SavedProfilesManager";
import { getIndexerGroups, sortGroups } from "./indexers/indexerUtils";

export interface IndexerSelectorPanelProps {
  indexers: Indexer[];
  selectionState: IndexerSelectionState;
  onSelectionChange: (state: IndexerSelectionState) => void;
  profiles: IndexerProfile[];
  onApplyProfile: (profile: IndexerProfile) => void;
  onRenameProfile?: ((id: string, name: string) => boolean) | undefined;
  onDeleteProfile?: ((id: string) => void) | undefined;
}

export function IndexerSelectorPanel({
  indexers,
  selectionState,
  onSelectionChange,
  profiles,
  onApplyProfile,
  onRenameProfile,
  onDeleteProfile,
}: IndexerSelectorPanelProps) {
  const [searchFilter, setSearchFilter] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const filterInputRef = useRef<HTMLInputElement | null>(null);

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

  const isFiltered =
    searchFilter.trim().length > 0 || selectedCategory !== null;

  const filteredIndexers = useMemo(() => {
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
      return matchesText && matchesCategory;
    });
  }, [indexers, searchFilter, selectedCategory]);

  const handleIndexerToggle = (indexerId: string) => {
    const isSelected = selectionState.selectedIndexers.includes(indexerId);
    const newSelected = isSelected
      ? selectionState.selectedIndexers.filter((id) => id !== indexerId)
      : [...selectionState.selectedIndexers, indexerId];

    onSelectionChange({
      ...selectionState,
      selectedIndexers: newSelected,
      searchMode: newSelected.length === 0 ? "all" : selectionState.searchMode,
    });
  };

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
            inputClassName="h-10 pl-10 pr-10 bg-secondary/30 border border-input focus:border-ring focus:ring-4 focus:ring-ring/20 transition-all rounded-full shadow-sm"
          />
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSelectAll}
              className="px-4 bg-secondary/50 border border-border/60 hover:border-primary/50 hover:bg-primary/5 rounded-full transition-all font-semibold text-xs shadow-sm"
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
              className="px-4 bg-secondary/50 border border-border/60 hover:border-primary/50 hover:bg-primary/5 rounded-full transition-all font-semibold text-xs shadow-sm"
            >
              {isFiltered ? "Deselect Filtered" : "None"}
            </Button>
          </div>
        </div>

        <IndexerCategoryPills
          categoryGroups={categoryGroups}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
        />

        <IndexerListGrid
          filteredIndexers={filteredIndexers}
          selectedIndexers={selectionState.selectedIndexers}
          onToggleIndexer={handleIndexerToggle}
        />
      </div>
    </CardContent>
  );
}
