import { memo, useEffect, useId, useMemo, useRef, useState } from "react";

import {
  AlertCircle,
  Check,
  ChevronDown,
  Globe,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { SectionHeading } from "@/components/ui/section-heading";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import type { IndexerProfile } from "@/hooks/useIndexerProfiles";
import { getSafeUrl } from "@/lib/utils";

import type { Indexer, IndexerSelectionState } from "../types/indexer";
import { ErrorDisplay } from "./ErrorDisplay";
import { LoadingState } from "./LoadingState";

interface IndexerSelectorProps {
  indexers: Indexer[];
  loading: boolean;
  error: string | null;
  selectionState: IndexerSelectionState;
  onSelectionChange: (state: IndexerSelectionState) => void;
  onRefetch: (refresh?: boolean) => void;
  profiles?: IndexerProfile[];
  onCreateProfile?: (
    name: string,
    indexerIds: string[]
  ) => IndexerProfile | null;
  onRenameProfile?: (id: string, name: string) => boolean;
  onDeleteProfile?: (id: string) => void;
  onProfileNotice?: (message: string) => void;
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

export const IndexerSelector = memo(function IndexerSelector({
  indexers,
  loading,
  error,
  selectionState,
  onSelectionChange,
  onRefetch,
  profiles = [],
  onCreateProfile,
  onRenameProfile,
  onDeleteProfile,
  onProfileNotice,
}: IndexerSelectorProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [searchFilter, setSearchFilter] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [editingProfileName, setEditingProfileName] = useState("");
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const headingId = useId();
  const panelId = useId();
  const categoryFilterLabelId = useId();
  const filterInputRef = useRef<HTMLInputElement | null>(null);
  const { announcePolite, announceAssertive } = useAnnouncer();
  const prevLoadingRef = useRef(false);
  const prevErrorRef = useRef<string | null>(null);

  useEffect(() => {
    if (loading && indexers.length === 0 && !prevLoadingRef.current) {
      announcePolite("Loading indexers...");
    }
    prevLoadingRef.current = loading;
  }, [announcePolite, indexers.length, loading]);

  useEffect(() => {
    if (error && error !== prevErrorRef.current) {
      announceAssertive(error);
    }
    prevErrorRef.current = error;
  }, [announceAssertive, error]);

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

  const handleModeChange = (mode: "all" | "selected") => {
    onSelectionChange({
      ...selectionState,
      searchMode: mode,
    });
  };

  const liveIndexerIds = useMemo(
    () => new Set(indexers.map((idx) => idx.id)),
    [indexers]
  );

  const isProfileActive = (profile: IndexerProfile): boolean => {
    if (selectionState.searchMode !== "selected") return false;
    const validProfileIds =
      indexers.length > 0
        ? profile.indexerIds.filter((id) => liveIndexerIds.has(id))
        : profile.indexerIds;
    if (validProfileIds.length === 0) return false;
    if (validProfileIds.length !== selectionState.selectedIndexers.length) {
      return false;
    }
    const selectedSet = new Set(selectionState.selectedIndexers);
    return validProfileIds.every((id) => selectedSet.has(id));
  };

  const handleApplyProfile = (profile: IndexerProfile) => {
    const validIds =
      indexers.length > 0
        ? profile.indexerIds.filter((id) => liveIndexerIds.has(id))
        : profile.indexerIds;
    const missingIds =
      indexers.length > 0
        ? profile.indexerIds.filter((id) => !liveIndexerIds.has(id))
        : [];

    if (validIds.length === 0) {
      const msg = `Profile "${profile.name}" has no currently available indexers`;
      setProfileNotice(msg);
      onProfileNotice?.(msg);
      announcePolite(msg);
      return;
    }

    onSelectionChange({
      selectedIndexers: validIds,
      searchMode: "selected",
    });

    if (missingIds.length > 0) {
      const msg = `Applied "${profile.name}" (${missingIds.length} unavailable indexer${missingIds.length > 1 ? "s" : ""} skipped: ${missingIds.join(", ")})`;
      setProfileNotice(msg);
      onProfileNotice?.(msg);
      announcePolite(msg);
    } else {
      setProfileNotice(null);
      announcePolite(
        `Applied indexer profile "${profile.name}" (${validIds.length} indexers)`
      );
    }
  };

  const handleSaveProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateProfile) return;
    const created = onCreateProfile(
      newProfileName,
      selectionState.selectedIndexers
    );
    if (created) {
      setNewProfileName("");
      setSavingProfile(false);
      setProfileNotice(null);
      announcePolite(`Saved indexer profile "${created.name}"`);
    }
  };

  const handleRenameSubmit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!onRenameProfile) return;
    if (onRenameProfile(id, editingProfileName)) {
      setEditingProfileId(null);
      setEditingProfileName("");
    }
  };

  if (loading && indexers.length === 0) {
    return <LoadingState message="Loading indexers..." />;
  }

  if (error && indexers.length === 0) {
    return <ErrorDisplay error={error} onRetry={() => onRefetch(true)} />;
  }

  return (
    <section aria-labelledby={headingId}>
      <Card className="border-border bg-background shadow-sm rounded-lg overflow-hidden">
        <CardHeader className="p-3 sm:p-6 sm:pb-3 border-b border-border/20">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <SectionHeading
              id={headingId}
              as="h2"
              icon={<Globe className="h-4 w-4 text-primary" />}
              iconContainerClassName="p-2 bg-primary/10 rounded-lg"
            >
              Indexers ({indexers.length})
            </SectionHeading>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={loading}
                onClick={() => onRefetch(true)}
                aria-label="Refresh indexers"
                title="Refresh indexers from Jackett"
                className="h-9 w-9 p-0 rounded-full hover:bg-primary/10 transition-colors focus-visible:ring-2 focus-visible:ring-primary"
              >
                <RefreshCw
                  className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsExpanded(!isExpanded)}
                aria-expanded={isExpanded}
                aria-controls={panelId}
                aria-label={
                  isExpanded
                    ? "Collapse indexer selection"
                    : "Expand indexer selection"
                }
                className="h-9 w-9 p-0 rounded-full hover:bg-primary/10 transition-colors focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-500 ${
                    isExpanded ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </Button>
            </div>
          </div>

          {/* Inline refresh error banner while preserving previously loaded indexers */}
          {error && indexers.length > 0 && (
            <div
              role="alert"
              className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{error}</span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onRefetch(true)}
                className="h-7 px-2.5 text-xs shrink-0"
              >
                <RefreshCw className="h-3 w-3 mr-1" aria-hidden="true" />
                Retry
              </Button>
            </div>
          )}

          {/* Search Mode Toggle & Inline Indexer Profiles */}
          <div className="space-y-2.5">
            <div
              role="group"
              aria-label="Search mode"
              className="flex flex-wrap items-center gap-2"
            >
              <Button
                type="button"
                variant={
                  selectionState.searchMode === "all" ? "default" : "outline"
                }
                size="sm"
                aria-pressed={selectionState.searchMode === "all"}
                onClick={() => handleModeChange("all")}
                className={`flex-1 min-w-[120px] flex items-center justify-center gap-2 h-9 rounded-full transition-all duration-300 shadow-sm ${
                  selectionState.searchMode === "all"
                    ? "bg-primary border-none text-primary-foreground font-semibold"
                    : "border-border/60 hover:border-primary/50 hover:bg-primary/5"
                }`}
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="text-xs">All Indexers</span>
              </Button>
              <Button
                type="button"
                variant={
                  selectionState.searchMode === "selected"
                    ? "default"
                    : "outline"
                }
                size="sm"
                aria-pressed={selectionState.searchMode === "selected"}
                onClick={() => handleModeChange("selected")}
                className={`flex-1 min-w-[120px] flex items-center justify-center gap-2 h-9 rounded-full transition-all duration-300 shadow-sm ${
                  selectionState.searchMode === "selected"
                    ? "bg-primary border-none text-primary-foreground font-semibold"
                    : "border-border/60 hover:border-primary/50 hover:bg-primary/5"
                }`}
                disabled={selectionState.selectedIndexers.length === 0}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="text-xs">
                  Selected ({selectionState.selectedIndexers.length})
                </span>
              </Button>
            </div>

            {/* Inline Saved Profile Pills + Save Profile Trigger */}
            {(profiles.length > 0 ||
              (onCreateProfile &&
                selectionState.selectedIndexers.length > 0)) && (
              <div
                role="group"
                aria-label="Indexer profiles"
                className="flex flex-wrap items-center gap-1.5"
              >
                {profiles.map((profile) => {
                  const active = isProfileActive(profile);
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleApplyProfile(profile)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
                        active
                          ? "bg-primary text-primary-foreground border-primary shadow-xs"
                          : "bg-secondary/40 text-foreground/85 border-border/60 hover:border-primary/50 hover:bg-primary/5"
                      }`}
                    >
                      <Layers className="h-3 w-3" aria-hidden="true" />
                      <span className="truncate max-w-[140px]">
                        {profile.name}
                      </span>
                      <span
                        className={`text-[10px] font-mono tabular-nums ${
                          active
                            ? "text-primary-foreground/80"
                            : "text-muted-foreground"
                        }`}
                      >
                        ({profile.indexerIds.length})
                      </span>
                    </button>
                  );
                })}

                {onCreateProfile &&
                  selectionState.selectedIndexers.length > 0 &&
                  !savingProfile && (
                    <button
                      type="button"
                      onClick={() => setSavingProfile(true)}
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold border border-dashed border-primary/50 text-primary hover:bg-primary/10 transition-colors"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      Save profile
                    </button>
                  )}
              </div>
            )}

            {/* Inline Save Profile Form */}
            {savingProfile && onCreateProfile && (
              <form
                onSubmit={handleSaveProfileSubmit}
                className="flex items-center gap-2 pt-0.5"
              >
                <Input
                  type="text"
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                  placeholder="Profile name (e.g. Movies 4K, Anime)..."
                  aria-label="New indexer profile name"
                  autoFocus
                  className="h-8 text-xs rounded-full flex-1"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={!newProfileName.trim()}
                  className="h-8 px-3 text-xs rounded-full font-semibold"
                >
                  Save
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSavingProfile(false);
                    setNewProfileName("");
                  }}
                  aria-label="Cancel saving profile"
                  className="h-8 w-8 p-0 rounded-full"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </form>
            )}

            {profileNotice && (
              <p
                role="status"
                className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-1.5"
              >
                {profileNotice}
              </p>
            )}
          </div>
        </CardHeader>

        <div
          id={panelId}
          inert={!isExpanded}
          aria-hidden={!isExpanded}
          className={`overflow-hidden transition-all duration-500 ease-in-out ${
            isExpanded
              ? "max-h-[1200px] opacity-100 visible"
              : "max-h-0 opacity-0 invisible"
          }`}
        >
          <CardContent className="pt-6">
            <div className="space-y-4">
              {/* Saved Profiles Management inside expanded panel */}
              {profiles.length > 0 && (onRenameProfile || onDeleteProfile) && (
                <div className="rounded-lg border border-border/60 bg-secondary/20 p-3 space-y-2">
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Saved Profiles ({profiles.length})
                  </span>
                  <div className="space-y-1.5">
                    {profiles.map((profile) => (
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
                              onChange={(e) =>
                                setEditingProfileName(e.target.value)
                              }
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
                              onClick={() => setEditingProfileId(null)}
                              className="h-7 px-2 text-xs"
                            >
                              Cancel
                            </Button>
                          </form>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleApplyProfile(profile)}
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
                                  <Pencil
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                </Button>
                              )}
                              {onDeleteProfile && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Delete profile ${profile.name}`}
                                  onClick={() => onDeleteProfile(profile.id)}
                                  className="h-7 w-7 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                >
                                  <Trash2
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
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
                          onClick={() =>
                            setSelectedCategory(isActive ? null : group)
                          }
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
              <div className="max-h-80 overflow-y-auto pr-2 custom-scrollbar">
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
                      className: string;
                      title?: string;
                    } | null = null;
                    if (circuitState === "open") {
                      healthBadge = {
                        label: cooldownSec
                          ? `Cooldown ${cooldownSec}s`
                          : "Cooldown",
                        className:
                          "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
                        title:
                          indexer.last_error?.trim() || "Circuit breaker open",
                      };
                    } else if (circuitState === "half_open") {
                      healthBadge = {
                        label: "Probing",
                        className:
                          "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
                        title:
                          indexer.last_error?.trim() ||
                          "Circuit breaker half-open",
                      };
                    } else if (hasError) {
                      healthBadge = {
                        label: "Error",
                        className:
                          "bg-destructive/15 text-destructive border-destructive/30",
                        title: indexer.last_error?.trim() || "Indexer error",
                      };
                    } else if (circuitState === "closed") {
                      healthBadge = {
                        label: "Healthy",
                        className:
                          "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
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
                          <label className="flex items-center gap-3 flex-1 min-w-0 min-h-[44px] cursor-pointer rounded-lg focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2">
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
                                variant="outline"
                                title={healthBadge.title}
                                className={`px-1.5 py-0 text-[10px] font-semibold leading-4 rounded-md ${healthBadge.className}`}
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
                        variant="outline"
                        className="px-3 py-1 bg-primary/15 border-primary/30 text-primary font-bold text-[10px] rounded-full shadow-sm"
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
        </div>
      </Card>
    </section>
  );
});
