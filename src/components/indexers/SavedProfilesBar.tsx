import type { RefObject } from "react";

import { Layers, Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { IndexerProfile } from "@/hooks/useIndexerProfiles";

export interface SavedProfilesBarProps {
  profiles: IndexerProfile[];
  selectedIndexerCount: number;
  canCreateProfile: boolean;
  savingProfile: boolean;
  newProfileName: string;
  profileNotice: string | null;
  saveProfileBtnRef: RefObject<HTMLButtonElement | null>;
  isProfileActive: (profile: IndexerProfile) => boolean;
  onApplyProfile: (profile: IndexerProfile) => void;
  onStartSaveProfile: () => void;
  onNewProfileNameChange: (value: string) => void;
  onSaveProfileSubmit: (e: React.FormEvent) => void;
  onCancelSaveProfile: () => void;
}

export function SavedProfilesBar({
  profiles,
  selectedIndexerCount,
  canCreateProfile,
  savingProfile,
  newProfileName,
  profileNotice,
  saveProfileBtnRef,
  isProfileActive,
  onApplyProfile,
  onStartSaveProfile,
  onNewProfileNameChange,
  onSaveProfileSubmit,
  onCancelSaveProfile,
}: SavedProfilesBarProps) {
  const showProfileRow =
    profiles.length > 0 || (canCreateProfile && selectedIndexerCount > 0);

  return (
    <>
      {showProfileRow && (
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
                onClick={() => onApplyProfile(profile)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-secondary/40 text-foreground/85 border-control-border hover:border-control-border-primary hover:bg-primary/5"
                }`}
              >
                <Layers className="h-3 w-3" aria-hidden="true" />
                <span className="truncate max-w-[140px]">{profile.name}</span>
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

          {canCreateProfile && selectedIndexerCount > 0 && !savingProfile && (
            <button
              ref={saveProfileBtnRef}
              type="button"
              onClick={onStartSaveProfile}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold border border-dashed border-control-border-primary text-primary hover:bg-primary/10 transition-colors"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              Save profile
            </button>
          )}
        </div>
      )}

      {savingProfile && canCreateProfile && (
        <form
          onSubmit={onSaveProfileSubmit}
          className="flex items-center gap-2 pt-0.5"
        >
          <Input
            type="text"
            value={newProfileName}
            onChange={(e) => onNewProfileNameChange(e.target.value)}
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
            onClick={onCancelSaveProfile}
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
    </>
  );
}
