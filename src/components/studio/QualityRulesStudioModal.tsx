import {
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { EyeOff, ShieldAlert, SlidersHorizontal, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Tabs, TabsList, TabsPanel, TabsTrigger } from "@/components/ui/tabs";
import type { HiddenReleaseEntry } from "@/hooks/useHiddenReleases";
import type {
  QualityProfile,
  QualityProfileWeights,
} from "@/lib/qualityProfiles";
import type { JackettSearchResult, QualityPresetId } from "@/types/search";

import { HiddenReleasesTab } from "./HiddenReleasesTab";
import { QualityProfilesTab } from "./QualityProfilesTab";
import { ReleaseRulesTab } from "./ReleaseRulesTab";

export type StudioTab = "profiles" | "rules" | "hidden";

export interface QualityRulesStudioModalProps {
  open: boolean;
  initialTab?: StudioTab | undefined;
  onClose: () => void;
  restoreFocusTo?:
    RefObject<HTMLElement | null> | HTMLElement | null | undefined;
  results: JackettSearchResult[];
  // Quality profiles
  allProfiles: QualityProfile[];
  customProfileCount: number;
  activeProfileId: QualityPresetId;
  onSelectActiveProfile: (id: QualityPresetId) => void;
  onDuplicateProfile: (
    sourceId: QualityPresetId,
    label?: string
  ) => QualityProfile | null;
  onUpdateProfile: (
    id: string,
    patch: {
      label?: string;
      description?: string;
      weights?: QualityProfileWeights;
    }
  ) => void;
  onDeleteProfile: (id: string) => void;
  // Release rules
  blockedGroups: string[];
  blockedKeywords: string[];
  bypassRules: boolean;
  onToggleBypassRules: () => void;
  onAddBlockedGroup: (group: string) => boolean;
  onRemoveBlockedGroup: (group: string) => void;
  onAddBlockedKeyword: (keyword: string) => boolean;
  onRemoveBlockedKeyword: (keyword: string) => void;
  // Hidden releases
  hiddenReleases: HiddenReleaseEntry[];
  onUnhideKeys: (keys: string[]) => void;
  onClearAllHidden: () => void;
}

export function QualityRulesStudioModal({
  open,
  initialTab = "profiles",
  onClose,
  restoreFocusTo,
  results,
  allProfiles,
  customProfileCount,
  activeProfileId,
  onSelectActiveProfile,
  onDuplicateProfile,
  onUpdateProfile,
  onDeleteProfile,
  blockedGroups,
  blockedKeywords,
  bypassRules,
  onToggleBypassRules,
  onAddBlockedGroup,
  onRemoveBlockedGroup,
  onAddBlockedKeyword,
  onRemoveBlockedKeyword,
  hiddenReleases,
  onUnhideKeys,
  onClearAllHidden,
}: QualityRulesStudioModalProps) {
  const titleId = useId();
  const [activeTab, setActiveTab] = useState<StudioTab>(initialTab);
  const profilesFlushRef = useRef<(() => void) | null>(null);

  const handleClose = useCallback(() => {
    profilesFlushRef.current?.();
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    } else {
      profilesFlushRef.current?.();
    }
  }, [initialTab, open]);

  const totalRulesCount = blockedGroups.length + blockedKeywords.length;

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      labelledBy={titleId}
      restoreFocusTo={restoreFocusTo}
      panelClassName="max-w-3xl w-full rounded-2xl border border-border bg-background shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
    >
      <div className="flex flex-col flex-1 min-h-0 p-4 sm:p-5 gap-3 sm:gap-4">
        <div className="shrink-0 flex items-center justify-between gap-2 border-b border-border/60 pb-3">
          <div>
            <h2 id={titleId} className="text-base font-bold text-foreground">
              Quality &amp; Release Rules Studio
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Customize Best Match scoring profiles, persistent block rules, and
              hidden releases.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleClose}
            aria-label="Close quality and rules studio"
            className="h-8 w-8 rounded-full shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="flex flex-col flex-1 min-h-0 gap-3 sm:gap-4"
        >
          <TabsList
            aria-label="Quality and rules sections"
            className="shrink-0 flex flex-wrap items-center gap-1.5 border-b border-border/50 pb-2.5"
          >
            <TabsTrigger
              value="profiles"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
                activeTab === "profiles"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground border-control-border hover:text-foreground"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Quality Profiles
            </TabsTrigger>
            <TabsTrigger
              value="rules"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
                activeTab === "rules"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground border-control-border hover:text-foreground"
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Release Rules
              {totalRulesCount > 0 && (
                <span className="font-mono tabular-nums text-[10px] opacity-85">
                  ({totalRulesCount})
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger
              value="hidden"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
                activeTab === "hidden"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground border-control-border hover:text-foreground"
              }`}
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              Hidden Releases
              {hiddenReleases.length > 0 && (
                <span className="font-mono tabular-nums text-[10px] opacity-85">
                  ({hiddenReleases.length})
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsPanel
            value="profiles"
            className="flex-1 min-h-0 overflow-y-auto"
          >
            <QualityProfilesTab
              allProfiles={allProfiles}
              customProfileCount={customProfileCount}
              activeProfileId={activeProfileId}
              results={results}
              onSelectActiveProfile={onSelectActiveProfile}
              onDuplicateProfile={onDuplicateProfile}
              onUpdateProfile={onUpdateProfile}
              onDeleteProfile={onDeleteProfile}
              flushRef={profilesFlushRef}
            />
          </TabsPanel>
          <TabsPanel value="rules" className="flex-1 min-h-0 overflow-y-auto">
            <ReleaseRulesTab
              blockedGroups={blockedGroups}
              blockedKeywords={blockedKeywords}
              bypassRules={bypassRules}
              onToggleBypassRules={onToggleBypassRules}
              onAddBlockedGroup={onAddBlockedGroup}
              onRemoveBlockedGroup={onRemoveBlockedGroup}
              onAddBlockedKeyword={onAddBlockedKeyword}
              onRemoveBlockedKeyword={onRemoveBlockedKeyword}
            />
          </TabsPanel>
          <TabsPanel value="hidden" className="flex-1 min-h-0 overflow-y-auto">
            <HiddenReleasesTab
              hiddenReleases={hiddenReleases}
              currentResults={results}
              onUnhideKeys={onUnhideKeys}
              onClearAllHidden={onClearAllHidden}
            />
          </TabsPanel>
        </Tabs>
      </div>
    </ModalDialog>
  );
}
