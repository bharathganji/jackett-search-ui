import { type RefObject, useRef, useState } from "react";

import { Pencil, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type { IndexerProfile } from "@/hooks/useIndexerProfiles";

export interface SavedProfilesManagerProps {
  profiles: IndexerProfile[];
  filterInputRef: RefObject<HTMLInputElement | null>;
  onApplyProfile: (profile: IndexerProfile) => void;
  onRenameProfile?: ((id: string, name: string) => boolean) | undefined;
  onDeleteProfile?: ((id: string) => void) | undefined;
}

export function SavedProfilesManager({
  profiles,
  filterInputRef,
  onApplyProfile,
  onRenameProfile,
  onDeleteProfile,
}: SavedProfilesManagerProps) {
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [editingProfileName, setEditingProfileName] = useState("");
  const renameBtnRefs = useRef<Map<string, HTMLButtonElement | null>>(
    new Map()
  );
  const deleteBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const { restoreFocus } = useFocusRestoration();

  if (profiles.length === 0 || (!onRenameProfile && !onDeleteProfile)) {
    return null;
  }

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
  );
}
