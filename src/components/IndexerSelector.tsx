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
  RefreshCw,
  Search,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ErrorBanner } from "@/components/ui/error-banner";
import { SectionHeading } from "@/components/ui/section-heading";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type { IndexerProfile } from "@/hooks/useIndexerProfiles";
import type { IndexerHealthOverride } from "@/hooks/useIndexers";

import type {
  Indexer,
  IndexerSelectionState,
  IndexerTestResponse,
} from "../types/indexer";
import { LoadingState } from "./LoadingState";

const ErrorDisplay = lazy(() =>
  import("./ErrorDisplay").then((m) => ({
    default: m.ErrorDisplay,
  }))
);

const SavedProfilesBar = lazy(() =>
  import("./indexers/SavedProfilesBar").then((m) => ({
    default: m.SavedProfilesBar,
  }))
);

const loadIndexerSelectorPanel = () =>
  import("./IndexerSelectorPanel").then((m) => ({
    default: m.IndexerSelectorPanel,
  }));

const IndexerSelectorPanel = lazy(loadIndexerSelectorPanel);

interface IndexerSelectorProps {
  indexers: Indexer[];
  healthOverrides?: Record<string, IndexerHealthOverride> | undefined;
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
  onPrepareProfiles?: (() => void) | undefined;
  onIndexerTested?: ((result: IndexerTestResponse) => void) | undefined;
}

export const IndexerSelector = memo(function IndexerSelector({
  indexers,
  healthOverrides,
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
  onPrepareProfiles,
  onIndexerTested,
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
    onPrepareProfiles?.();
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
    return <LoadingState message="Loading indexers..." announce={false} />;
  }

  if (error && indexers.length === 0) {
    return (
      <Suspense fallback={null}>
        <ErrorDisplay error={error} onRetry={() => onRefetch(true)} />
      </Suspense>
    );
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
                pending={loading}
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

          {error && indexers.length > 0 && (
            <ErrorBanner
              announceMode="visual-only"
              message={error}
              icon={
                <AlertCircle
                  className="h-4 w-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              }
              action={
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
              }
              className="mb-3 items-center bg-destructive/5 px-3 py-2 text-xs"
            />
          )}

          <div className="space-y-2.5">
            <div
              role="group"
              aria-label="Indexer search scope"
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
                    : "border-control-border hover:border-control-border-primary hover:bg-primary/5"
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
                    : "border-control-border hover:border-control-border-primary hover:bg-primary/5"
                }`}
                disabled={selectionState.selectedIndexers.length === 0}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="text-xs">
                  Selected ({selectionState.selectedIndexers.length})
                </span>
              </Button>
            </div>

            {(profiles.length > 0 ||
              savingProfile ||
              Boolean(profileNotice) ||
              (Boolean(onCreateProfile) &&
                selectionState.selectedIndexers.length > 0)) && (
              <Suspense fallback={null}>
                <SavedProfilesBar
                  profiles={profiles}
                  selectedIndexerCount={selectionState.selectedIndexers.length}
                  canCreateProfile={Boolean(onCreateProfile)}
                  savingProfile={savingProfile}
                  newProfileName={newProfileName}
                  profileNotice={profileNotice}
                  saveProfileBtnRef={saveProfileBtnRef}
                  isProfileActive={isProfileActive}
                  onApplyProfile={handleApplyProfile}
                  onStartSaveProfile={() => {
                    onPrepareProfiles?.();
                    setSavingProfile(true);
                  }}
                  onNewProfileNameChange={setNewProfileName}
                  onSaveProfileSubmit={handleSaveProfileSubmit}
                  onCancelSaveProfile={handleCancelSaveProfile}
                />
              </Suspense>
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
                healthOverrides={healthOverrides}
                selectionState={selectionState}
                onSelectionChange={onSelectionChange}
                profiles={profiles}
                onApplyProfile={handleApplyProfile}
                onRenameProfile={onRenameProfile}
                onDeleteProfile={onDeleteProfile}
                onIndexerTested={onIndexerTested}
              />
            </Suspense>
          </div>
        )}
      </Card>
    </section>
  );
});
