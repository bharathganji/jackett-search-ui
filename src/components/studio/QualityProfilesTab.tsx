import { useMemo, useState } from "react";

import { Plus, Sparkles, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  MAX_CUSTOM_QUALITY_PROFILES,
  type QualityProfile,
  type QualityProfileWeights,
  scoreResultForQualityProfile,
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
}: QualityProfilesTabProps) {
  const [selectedId, setSelectedId] =
    useState<QualityPresetId>(activeProfileId);

  const selectedProfile = useMemo(
    () => allProfiles.find((p) => p.id === selectedId) ?? allProfiles[0]!,
    [allProfiles, selectedId]
  );

  const canCreateMore = customProfileCount < MAX_CUSTOM_QUALITY_PROFILES;

  const handleDuplicate = (sourceId: QualityPresetId) => {
    const created = onDuplicateProfile(sourceId);
    if (created) {
      setSelectedId(created.id);
      onSelectActiveProfile(created.id);
    }
  };

  const handleDelete = (id: string) => {
    onDeleteProfile(id);
    if (selectedId === id) setSelectedId("balanced_1080p");
    if (activeProfileId === id) onSelectActiveProfile("balanced_1080p");
  };

  const topPreview = useMemo(() => {
    if (results.length === 0) return [];
    return results
      .slice(0, 60)
      .map((item) => ({
        title: item.Title,
        score: Math.round(scoreResultForQualityProfile(item, selectedProfile)),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }, [results, selectedProfile]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-[210px_1fr] gap-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Profiles ({customProfileCount}/{MAX_CUSTOM_QUALITY_PROFILES})
            </span>
            <Button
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
            {allProfiles.map((profile) => {
              const isSelected = profile.id === selectedProfile.id;
              const isActive = profile.id === activeProfileId;
              return (
                <li key={profile.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedId(profile.id)}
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
                      onClick={() => handleDelete(profile.id)}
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
          profile={selectedProfile}
          canCreateMore={canCreateMore}
          onDuplicate={handleDuplicate}
          onUpdateProfile={onUpdateProfile}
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
            <ul className="space-y-0.5">
              {topPreview.map((item, idx) => (
                <li
                  key={`${item.title}-${idx}`}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="truncate text-foreground/90">
                    {idx + 1}. {item.title}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] font-bold text-primary shrink-0">
                    {item.score} pts
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Button
          type="button"
          size="sm"
          disabled={selectedProfile.id === activeProfileId}
          onClick={() => onSelectActiveProfile(selectedProfile.id)}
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
