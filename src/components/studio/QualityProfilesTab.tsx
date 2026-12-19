import {
  type MutableRefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Plus, Sparkles, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import {
  MAX_CUSTOM_QUALITY_PROFILES,
  type QualityProfile,
  type QualityProfileWeights,
  explainQualityProfileScore,
  formatScoreDelta,
  prepareQualityProfileTerms,
} from "@/lib/qualityProfiles";
import type { JackettSearchResult, QualityPresetId } from "@/types/search";

import { QualityProfileEditor } from "./QualityProfileEditor";

interface QualityProfilesTabProps {
  allProfiles: QualityProfile[];
  customProfileCount: number;
  activeProfileId: QualityPresetId;
  results: JackettSearchResult[];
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
  flushRef?: MutableRefObject<(() => void) | null> | undefined;
}

const TEXT_COMMIT_DEBOUNCE_MS = 300;

interface PendingProfilePatch {
  id: string;
  label?: string;
  description?: string;
  weights?: QualityProfileWeights;
}

export function QualityProfilesTab({
  allProfiles,
  customProfileCount,
  activeProfileId,
  results,
  onSelectActiveProfile,
  onDuplicateProfile,
  onUpdateProfile,
  onDeleteProfile,
  flushRef,
}: QualityProfilesTabProps) {
  const [selectedId, setSelectedId] =
    useState<QualityPresetId>(activeProfileId);
  const [draftProfile, setDraftProfile] = useState<QualityProfile | null>(null);
  const pendingPatchRef = useRef<PendingProfilePatch | null>(null);
  const textTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onUpdateProfileRef = useRef(onUpdateProfile);
  onUpdateProfileRef.current = onUpdateProfile;
  const profileRowRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const duplicateButtonRef = useRef<HTMLButtonElement>(null);
  const { scheduleListFocus } = useFocusRestoration();

  const selectedProfile = useMemo(
    () => allProfiles.find((p) => p.id === selectedId) ?? allProfiles[0]!,
    [allProfiles, selectedId]
  );

  const displayedProfile =
    draftProfile && draftProfile.id === selectedProfile.id
      ? draftProfile
      : selectedProfile;

  const clearTextTimer = useCallback(() => {
    if (textTimerRef.current !== null) {
      clearTimeout(textTimerRef.current);
      textTimerRef.current = null;
    }
  }, []);

  const flushPendingDraft = useCallback(() => {
    clearTextTimer();
    const pending = pendingPatchRef.current;
    if (!pending) return;
    pendingPatchRef.current = null;
    const { id, ...patch } = pending;
    onUpdateProfileRef.current(id, patch);
  }, [clearTextTimer]);

  useEffect(() => {
    if (flushRef) {
      flushRef.current = flushPendingDraft;
    }
    return () => {
      flushPendingDraft();
      if (flushRef) {
        flushRef.current = null;
      }
    };
  }, [flushPendingDraft, flushRef]);

  const handleSelectProfile = (id: QualityPresetId) => {
    if (id === selectedId) return;
    flushPendingDraft();
    setDraftProfile(null);
    setSelectedId(id);
  };

  const handleDraftWeightsChange = useCallback(
    (nextWeights: QualityProfileWeights) => {
      if (selectedProfile.builtIn) return;
      const base =
        draftProfile && draftProfile.id === selectedProfile.id
          ? draftProfile
          : selectedProfile;
      setDraftProfile({ ...base, weights: nextWeights });
      const prev = pendingPatchRef.current;
      pendingPatchRef.current =
        prev && prev.id === selectedProfile.id
          ? { ...prev, weights: nextWeights }
          : { id: selectedProfile.id, weights: nextWeights };
    },
    [draftProfile, selectedProfile]
  );

  const handleImmediateWeightsChange = useCallback(
    (nextWeights: QualityProfileWeights) => {
      if (selectedProfile.builtIn) return;
      const base =
        draftProfile && draftProfile.id === selectedProfile.id
          ? draftProfile
          : selectedProfile;
      setDraftProfile({ ...base, weights: nextWeights });
      const prev = pendingPatchRef.current;
      pendingPatchRef.current =
        prev && prev.id === selectedProfile.id
          ? { ...prev, weights: nextWeights }
          : { id: selectedProfile.id, weights: nextWeights };
      flushPendingDraft();
    },
    [draftProfile, flushPendingDraft, selectedProfile]
  );

  const handleDraftTextChange = useCallback(
    (field: "label" | "description", value: string) => {
      if (selectedProfile.builtIn) return;
      const base =
        draftProfile && draftProfile.id === selectedProfile.id
          ? draftProfile
          : selectedProfile;
      setDraftProfile({ ...base, [field]: value });
      const prev = pendingPatchRef.current;
      pendingPatchRef.current =
        prev && prev.id === selectedProfile.id
          ? { ...prev, [field]: value }
          : { id: selectedProfile.id, [field]: value };
      clearTextTimer();
      textTimerRef.current = setTimeout(() => {
        flushPendingDraft();
      }, TEXT_COMMIT_DEBOUNCE_MS);
    },
    [clearTextTimer, draftProfile, flushPendingDraft, selectedProfile]
  );

  const canCreateMore = customProfileCount < MAX_CUSTOM_QUALITY_PROFILES;

  const handleDuplicate = (sourceId: QualityPresetId) => {
    flushPendingDraft();
    setDraftProfile(null);
    const created = onDuplicateProfile(sourceId);
    if (created) {
      setSelectedId(created.id);
      onSelectActiveProfile(created.id);
    }
  };

  const handleDelete = (id: string, index: number) => {
    if (pendingPatchRef.current?.id === id) {
      clearTextTimer();
      pendingPatchRef.current = null;
    } else {
      flushPendingDraft();
    }
    setDraftProfile(null);
    onDeleteProfile(id);
    if (selectedId === id) setSelectedId("balanced_1080p");
    if (activeProfileId === id) onSelectActiveProfile("balanced_1080p");
    scheduleListFocus(
      () => Array.from(profileRowRefs.current.values()),
      index,
      () => duplicateButtonRef.current
    );
  };

  const handleActivateProfile = (id: QualityPresetId) => {
    flushPendingDraft();
    onSelectActiveProfile(id);
  };

  const topPreview = useMemo(() => {
    if (results.length === 0) return [];
    const preparedTerms = prepareQualityProfileTerms(displayedProfile);
    return results
      .slice(0, 60)
      .map((item) => {
        const explanation = explainQualityProfileScore(
          item,
          displayedProfile,
          preparedTerms
        );
        const topFactors = [...explanation.factors]
          .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
          .slice(0, 4);
        return {
          title: item.Title,
          score: Math.round(explanation.total),
          factors: topFactors,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }, [results, displayedProfile]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-[210px_1fr] gap-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Profiles ({customProfileCount}/{MAX_CUSTOM_QUALITY_PROFILES})
            </span>
            <Button
              ref={duplicateButtonRef}
              type="button"
              variant="outline"
              size="sm"
              disabled={!canCreateMore}
              onClick={() => handleDuplicate(selectedProfile.id)}
              className="h-6 px-2 text-[11px] rounded-full gap-1"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              Duplicate
            </Button>
          </div>

          <ul className="space-y-1 max-h-72 overflow-y-auto pr-1">
            {allProfiles.map((profile, index) => {
              const isSelected = profile.id === selectedProfile.id;
              const isActive = profile.id === activeProfileId;
              return (
                <li key={profile.id} className="flex items-center gap-1">
                  <button
                    ref={(node) => {
                      if (node) {
                        profileRowRefs.current.set(profile.id, node);
                      } else {
                        profileRowRefs.current.delete(profile.id);
                      }
                    }}
                    type="button"
                    aria-current={isSelected ? "true" : undefined}
                    onClick={() => handleSelectProfile(profile.id)}
                    className={`flex-1 min-w-0 text-left rounded-lg px-2.5 py-2 text-xs transition-colors border ${
                      isSelected
                        ? "border-primary bg-primary/10 text-foreground font-semibold"
                        : "border-transparent hover:bg-secondary/60 text-foreground/80"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate">{profile.label}</span>
                      {isActive && (
                        <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded-full bg-primary text-primary-foreground shrink-0">
                          Active
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-muted-foreground">
                      {profile.builtIn ? "Built-in preset" : "Custom profile"}
                    </span>
                  </button>
                  {!profile.builtIn && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="minIcon"
                      aria-label={`Delete profile ${profile.label}`}
                      onClick={() => handleDelete(profile.id, index)}
                      className="text-muted-foreground hover:text-destructive shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        <QualityProfileEditor
          profile={displayedProfile}
          canCreateMore={canCreateMore}
          onDuplicate={handleDuplicate}
          onUpdateProfile={onUpdateProfile}
          onDraftWeightsChange={handleDraftWeightsChange}
          onCommitWeights={flushPendingDraft}
          onDraftTextChange={handleDraftTextChange}
          onCommitText={flushPendingDraft}
          onImmediateWeightsChange={handleImmediateWeightsChange}
        />
      </div>

      <div className="rounded-xl border border-border/70 bg-secondary/20 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <Sparkles className="h-3 w-3 text-primary" aria-hidden="true" />
            Live Top Matches Preview
          </div>
          {topPreview.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Run a search to preview live Best Match scores for this profile.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {topPreview.map((item, idx) => (
                <li
                  key={`${item.title}-${idx}`}
                  className="space-y-0.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-foreground/90">
                      {idx + 1}. {item.title}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] font-bold text-primary shrink-0">
                      {item.score} pts
                    </span>
                  </div>
                  {item.factors.length > 0 && (
                    <div className="flex flex-wrap gap-1 pl-3">
                      {item.factors.map((f) => (
                        <span
                          key={f.key}
                          className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0 text-[10px] font-mono tabular-nums ${
                            f.delta > 0
                              ? "border-badge-success-soft-border bg-badge-success-soft text-badge-success-soft-foreground"
                              : "border-destructive/30 bg-destructive/10 text-destructive"
                          }`}
                        >
                          <span>{f.label}</span>
                          <span className="font-bold">
                            {formatScoreDelta(f.delta)}
                          </span>
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
        <Button
          type="button"
          size="sm"
          disabled={selectedProfile.id === activeProfileId}
          onClick={() => handleActivateProfile(selectedProfile.id)}
          className="rounded-full shrink-0"
        >
          {selectedProfile.id === activeProfileId
            ? "Active Profile"
            : "Use Profile"}
        </Button>
      </div>
    </div>
  );
}
