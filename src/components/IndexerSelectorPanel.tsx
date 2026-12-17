import { useId, useMemo, useRef, useState } from "react";

import { Check, Globe, Pencil, Search, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type { IndexerProfile } from "@/hooks/useIndexerProfiles";
import { getSafeUrl } from "@/lib/utils";

import type { Indexer, IndexerSelectionState } from "../types/indexer";

export interface IndexerSelectorPanelProps {
  indexers: Indexer[];
  selectionState: IndexerSelectionState;
  onSelectionChange: (state: IndexerSelectionState) => void;
  profiles: IndexerProfile[];
  onApplyProfile: (profile: IndexerProfile) => void;
  onRenameProfile?: ((id: string, name: string) => boolean) | undefined;
  onDeleteProfile?: ((id: string) => void) | undefined;
}

const sortGroups = (groups: Iterable<string>): string[] =>
  Array.from(groups).sort((a, b) => {
    if (a === "Other") return 1;
    if (b === "Other") return -1;
    return a.localeCompare(b);
  });

const getIndexerGroups = (indexer: Indexer): string[] => {
  if (!indexer.categories?.length) return [];
  return sortGroups(
    new Set(
      indexer.categories.map((cat) =>
        typeof cat === "string" ? cat : (cat as { group: string }).group
      )
    )
  );
};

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
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [editingProfileName, setEditingProfileName] = useState("");

  const categoryFilterLabelId = useId();
  const filterInputRef = useRef<HTMLInputElement | null>(null);
  const renameBtnRefs = useRef<Map<string, HTMLButtonElement | null>>(
    new Map()
  );
  const deleteBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const { restoreFocus } = useFocusRestoration();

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

  const hasCategories = categoryGroups.length > 0;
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

  const handleRenameSubmit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!onRenameProfile) return;
    if (onRenameProfile(id, editingProfileName)) {
      setEditingProfileId(null);
      setEditingProfileName("");
      restoreFocus(
        () => renameBtnRefs.current.get(id) ?? filterInputRef.current
      );
    }
  };

  const handleRenameCancel = (id: string) => {
    setEditingProfileId(null);
    restoreFocus(() => renameBtnRefs.current.get(id) ?? filterInputRef.current);
  };

  const handleDeleteProfileClick = (id: string, index: number) => {
    if (!onDeleteProfile) return;
    onDeleteProfile(id);
    restoreFocus(() => {
      const remaining = deleteBtnRefs.current.filter(
        (el): el is HTMLButtonElement => Boolean(el && el.isConnected)
      );
      if (remaining.length > 0) {
        return remaining[Math.min(index, remaining.length - 1)] ?? null;
      }
      return filterInputRef.current;
    });
  };

  deleteBtnRefs.current.length = profiles.length;

  return (
    <CardContent className="pt-6">
      <div className="space-y-4">
        {/* Saved Profiles Management inside expanded panel */}
        {profiles.length > 0 && (onRenameProfile || onDeleteProfile) && (
          <div className="rounded-lg border border-border/60 bg-secondary/20 p-3 space-y-2">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Saved Profiles ({profiles.length})
            </span>
            <div className="space-y-1.5">
              {profiles.map((profile, index) => (
                <div
                  key={profile.id}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  {editingProfileId === profile.id ? (
                    <form
                      onSubmit={(e) => handleRenameSubmit(e, profile.id)}
                      className="flex items-center gap-1.5 flex-1"
                    >
                      <Input
                        type="text"
                        value={editingProfileName}
                        onChange={(e) => setEditingProfileName(e.target.value)}
                        aria-label={`Rename profile ${profile.name}`}
                        className="h-7 text-xs flex-1"
                        autoFocus
                      />
                      <Button
                        type="submit"
                        size="sm"
                        disabled={!editingProfileName.trim()}
                        className="h-7 px-2.5 text-xs"
                      >
                        Save
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRenameCancel(profile.id)}
                        className="h-7 px-2 text-xs"
                      >
                        Cancel
                      </Button>
                    </form>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onApplyProfile(profile)}
                        className="text-left font-semibold text-foreground hover:text-primary truncate flex-1"
                      >
                        {profile.name}{" "}
                        <span className="font-normal text-muted-foreground">
                          ({profile.indexerIds.length} indexers)
                        </span>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        {onRenameProfile && (
                          <Button
                            ref={(el) => {
                              renameBtnRefs.current.set(profile.id, el);
                            }}
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Rename profile ${profile.name}`}
                            onClick={() => {
                              setEditingProfileId(profile.id);
                              setEditingProfileName(profile.name);
                            }}
                            className="h-7 w-7 rounded-full"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                          </Button>
                        )}
                        {onDeleteProfile && (
                          <Button
                            ref={(el) => {
                              deleteBtnRefs.current[index] = el;
                            }}
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete profile ${profile.name}`}
                            onClick={() =>
                              handleDeleteProfileClick(profile.id, index)
                            }
                            className="h-7 w-7 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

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

        {/* Category Filter Bar */}
        {hasCategories && (
          <div className="space-y-2">
            <span
              id={categoryFilterLabelId}
              className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Filter websites by category:
            </span>
            <div
              role="group"
              aria-labelledby={categoryFilterLabelId}
              className="flex flex-wrap gap-1.5"
            >
              <button
                type="button"
                aria-pressed={selectedCategory === null}
                onClick={() => setSelectedCategory(null)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                  selectedCategory === null
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-secondary/40 text-foreground/80 border-border/60 hover:border-primary/50 hover:bg-primary/5"
                }`}
              >
                All Categories
              </button>
              {categoryGroups.map(({ group, count }) => {
                const isActive = selectedCategory === group;
                return (
                  <button
                    key={group}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSelectedCategory(isActive ? null : group)}
                    className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                      isActive
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-secondary/40 text-foreground/80 border-border/60 hover:border-primary/50 hover:bg-primary/5"
                    }`}
                  >
                    {group} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Indexer List */}
        <div className="relative max-h-80 overflow-y-auto pr-2 custom-scrollbar">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {filteredIndexers.map((indexer) => {
              const isSelected = selectionState.selectedIndexers.includes(
                indexer.id
              );
              const groups = getIndexerGroups(indexer);
              const fullCategoryTitle = groups.join(", ");
              const displayName = indexer.name?.trim() || indexer.id;
              const trackerType = indexer.type?.trim();
              const circuitState = indexer.circuit_state;
              const cooldownSec =
                typeof indexer.cooldown_remaining_s === "number" &&
                indexer.cooldown_remaining_s > 0
                  ? Math.ceil(indexer.cooldown_remaining_s)
                  : null;
              const hasError =
                Boolean(indexer.last_error?.trim()) ||
                (typeof indexer.consecutive_failures === "number" &&
                  indexer.consecutive_failures > 0);

              let healthBadge: {
                label: string;
                variant: "warningSoft" | "destructive" | "successSoft";
                title?: string;
              } | null = null;
              if (circuitState === "open") {
                healthBadge = {
                  label: cooldownSec ? `Cooldown ${cooldownSec}s` : "Cooldown",
                  variant: "warningSoft",
                  title: indexer.last_error?.trim() || "Circuit breaker open",
                };
              } else if (circuitState === "half_open") {
                healthBadge = {
                  label: "Probing",
                  variant: "warningSoft",
                  title:
                    indexer.last_error?.trim() || "Circuit breaker half-open",
                };
              } else if (hasError) {
                healthBadge = {
                  label: "Error",
                  variant: "destructive",
                  title: indexer.last_error?.trim() || "Indexer error",
                };
              } else if (circuitState === "closed") {
                healthBadge = {
                  label: "Healthy",
                  variant: "successSoft",
                };
              }

              return (
                <div
                  key={indexer.id}
                  className={`flex flex-col gap-1.5 p-3 min-h-[44px] rounded-xl border transition-all duration-300 ${
                    isSelected
                      ? "bg-primary/15 border-primary/50 shadow-sm"
                      : "bg-secondary/30 border-border/40 hover:border-primary/40 hover:bg-primary/5"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="relative flex items-center gap-3 flex-1 min-w-0 min-h-[44px] cursor-pointer rounded-lg focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2">
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={isSelected}
                        onChange={() => handleIndexerToggle(indexer.id)}
                      />
                      <span
                        aria-hidden="true"
                        className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
                          isSelected
                            ? "bg-primary border-primary"
                            : "border-muted-foreground/80"
                        }`}
                      >
                        {isSelected && (
                          <Check
                            className="h-3 w-3 text-primary-foreground stroke-[3px]"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                      <span
                        className={`text-sm font-semibold truncate ${isSelected ? "text-primary" : "text-foreground/80"}`}
                        title={displayName}
                      >
                        {displayName}
                      </span>
                    </label>
                    <a
                      href={getSafeUrl(indexer.site_link)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Visit ${displayName} website`}
                      className="text-muted-foreground hover:text-primary hover:bg-primary/10 p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full transition-all focus-visible:ring-2 focus-visible:ring-primary shrink-0"
                    >
                      <Globe className="h-4 w-4" aria-hidden="true" />
                    </a>
                  </div>
                  {(trackerType || healthBadge) && (
                    <div className="flex flex-wrap items-center gap-1.5 pl-8">
                      {trackerType && (
                        <Badge
                          variant="outline"
                          className="px-1.5 py-0 text-[10px] font-semibold leading-4 rounded-md capitalize"
                        >
                          {trackerType}
                        </Badge>
                      )}
                      {healthBadge && (
                        <Badge
                          variant={healthBadge.variant}
                          title={healthBadge.title}
                          className="px-1.5 py-0 text-[10px] font-semibold leading-4 rounded-md"
                        >
                          {healthBadge.label}
                        </Badge>
                      )}
                    </div>
                  )}
                  {groups.length > 0 && (
                    <div
                      className="flex flex-wrap gap-1 pl-8"
                      title={fullCategoryTitle}
                    >
                      {groups.slice(0, 3).map((group) => (
                        <Badge
                          key={group}
                          variant="secondary"
                          className="px-1.5 py-0 text-[10px] font-medium leading-4 rounded-md"
                        >
                          {group}
                        </Badge>
                      ))}
                      {groups.length > 3 && (
                        <Badge
                          variant="outline"
                          className="px-1.5 py-0 text-[10px] font-medium leading-4 rounded-md text-muted-foreground"
                        >
                          +{groups.length - 3}
                        </Badge>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Summary */}
        {selectionState.selectedIndexers.length > 0 && (
          <div className="pt-4 border-t border-border/30">
            <div className="flex flex-wrap gap-2">
              {selectionState.selectedIndexers.slice(0, 15).map((id) => (
                <Badge
                  key={id}
                  variant="info"
                  className="px-3 py-1 font-bold text-[10px] rounded-full shadow-sm"
                >
                  {id}
                </Badge>
              ))}
              {selectionState.selectedIndexers.length > 15 && (
                <Badge
                  variant="outline"
                  className="px-3 py-1 bg-secondary/50 border-border/60 text-muted-foreground text-[10px] font-bold rounded-full shadow-sm"
                >
                  +{selectionState.selectedIndexers.length - 15} MORE
                </Badge>
              )}
            </div>
          </div>
        )}
      </div>
    </CardContent>
  );
}
