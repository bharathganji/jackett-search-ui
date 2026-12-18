import { useCallback, useMemo, useRef, useState } from "react";

import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { SearchInput } from "@/components/ui/search-input";
import type { IndexerProfile } from "@/hooks/useIndexerProfiles";
import type { IndexerHealthOverride } from "@/hooks/useIndexers";

import type {
  Indexer,
  IndexerSelectionState,
  IndexerTestResponse,
} from "../types/indexer";
import { IndexerCategoryPills } from "./indexers/IndexerCategoryPills";
import { IndexerListGrid } from "./indexers/IndexerListGrid";
import { SavedProfilesManager } from "./indexers/SavedProfilesManager";
import { getIndexerGroups, sortGroups } from "./indexers/indexerUtils";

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
  const filterInputRef = useRef<HTMLInputElement | null>(null);
  const selectionStateRef = useRef(selectionState);
  selectionStateRef.current = selectionState;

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
      if (!Array.isArray(indexer.tags)) continue;
      for (const rawTag of indexer.tags) {
        const tag = rawTag.trim();
        if (!tag) continue;
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  }, [indexers]);

  const isFiltered =
    searchFilter.trim().length > 0 ||
    selectedCategory !== null ||
    selectedTag !== null;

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
      const matchesTag =
        !selectedTag ||
        Boolean(
          indexer.tags?.some(
            (t) => t.trim().toLowerCase() === selectedTag.toLowerCase()
          )
        );
      return matchesText && matchesCategory && matchesTag;
    });
  }, [indexers, searchFilter, selectedCategory, selectedTag]);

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
            inputClassName="h-10 pl-10 pr-10 bg-secondary/30 border border-input focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline focus-visible:outline-2 focus-visible:outline-transparent transition-all rounded-full shadow-sm"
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
                    : "bg-secondary/40 text-foreground/80 border-border/60 hover:border-primary/50 hover:bg-primary/5"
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
                        : "bg-secondary/40 text-foreground/80 border-border/60 hover:border-primary/50 hover:bg-primary/5"
                    }`}
                  >
                    {tag} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <IndexerListGrid
          filteredIndexers={filteredIndexers}
          selectedIndexers={selectionState.selectedIndexers}
          healthOverrides={healthOverrides}
          onToggleIndexer={handleIndexerToggle}
          onIndexerTested={onIndexerTested}
        />
      </div>
    </CardContent>
  );
}
