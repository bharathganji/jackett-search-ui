import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  AlertCircle,
  Check,
  ChevronDown,
  Globe,
  Layers,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SectionHeading } from "@/components/ui/section-heading";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type { IndexerProfile } from "@/hooks/useIndexerProfiles";

import type { Indexer, IndexerSelectionState } from "../types/indexer";
import { ErrorDisplay } from "./ErrorDisplay";
import { LoadingState } from "./LoadingState";

const loadIndexerSelectorPanel = () =>
  import("./IndexerSelectorPanel").then((m) => ({
    default: m.IndexerSelectorPanel,
  }));

const IndexerSelectorPanel = lazy(loadIndexerSelectorPanel);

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
  const [hasExpandedOnce, setHasExpandedOnce] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const headingId = useId();
  const panelId = useId();
  const saveProfileBtnRef = useRef<HTMLButtonElement | null>(null);
  const { announcePolite, announceAssertive } = useAnnouncer();
  const { restoreFocus } = useFocusRestoration();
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

  const handleToggleExpand = () => {
    setHasExpandedOnce(true);
    setIsExpanded((prev) => !prev);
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

  const handleApplyProfile = useCallback(
    (profile: IndexerProfile) => {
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
        if (onProfileNotice) {
          onProfileNotice(msg);
        } else {
          announcePolite(msg);
        }
        return;
      }

      onSelectionChange({
        selectedIndexers: validIds,
        searchMode: "selected",
      });

      if (missingIds.length > 0) {
        const msg = `Applied "${profile.name}" (${missingIds.length} unavailable indexer${missingIds.length > 1 ? "s" : ""} skipped: ${missingIds.join(", ")})`;
        setProfileNotice(msg);
        if (onProfileNotice) {
          onProfileNotice(msg);
        } else {
          announcePolite(msg);
        }
      } else {
        setProfileNotice(null);
        announcePolite(
          `Applied indexer profile "${profile.name}" (${validIds.length} indexers)`
        );
      }
    },
    [
      announcePolite,
      indexers.length,
      liveIndexerIds,
      onProfileNotice,
      onSelectionChange,
    ]
  );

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
      restoreFocus(() => saveProfileBtnRef.current);
    }
  };

  const handleCancelSaveProfile = () => {
    setSavingProfile(false);
    setNewProfileName("");
    restoreFocus(() => saveProfileBtnRef.current);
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
                onClick={handleToggleExpand}
                onPointerEnter={() => void loadIndexerSelectorPanel()}
                onFocus={() => void loadIndexerSelectorPanel()}
                aria-expanded={isExpanded}
                aria-controls={isExpanded ? panelId : undefined}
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
                      ref={saveProfileBtnRef}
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
                  onClick={handleCancelSaveProfile}
                  aria-label="Cancel saving profile"
                  className="h-8 w-8 p-0 rounded-full"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </form>
            )}

            {profileNotice && (
              <p className="text-xs text-badge-warning-soft-foreground bg-badge-warning-soft border border-badge-warning-soft-border rounded-lg px-3 py-1.5">
                {profileNotice}
              </p>
            )}
          </div>
        </CardHeader>

        {hasExpandedOnce && (
          <div
            id={panelId}
            inert={!isExpanded}
            aria-hidden={!isExpanded}
            className={`relative overflow-hidden transition-all duration-500 ease-in-out ${
              isExpanded
                ? "max-h-[1200px] opacity-100 visible"
                : "max-h-0 opacity-0 invisible"
            }`}
          >
            <Suspense fallback={null}>
              <IndexerSelectorPanel
                indexers={indexers}
                selectionState={selectionState}
                onSelectionChange={onSelectionChange}
                profiles={profiles}
                onApplyProfile={handleApplyProfile}
                onRenameProfile={onRenameProfile}
                onDeleteProfile={onDeleteProfile}
              />
            </Suspense>
          </div>
        )}
      </Card>
    </section>
  );
});
