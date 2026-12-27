import { useRef, useState } from "react";

import { Copy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { RemovableChipList } from "@/components/ui/removable-chip-list";
import { ScrollableRegion } from "@/components/ui/scrollable-region";
import {
  type QualityProfile,
  type QualityProfileWeights,
  cloneQualityProfileWeights,
} from "@/lib/qualityProfiles";
import type { QualityPresetId } from "@/types/search";

import { QualityProfileAdvancedWeights } from "./QualityProfileAdvancedWeights";
import { QualityWeightSlider } from "./QualityWeightSlider";

interface QualityProfileEditorProps {
  profile: QualityProfile;
  canCreateMore: boolean;
  onDuplicate: (sourceId: QualityPresetId) => void;
  onUpdateProfile: (
    id: string,
    patch: {
      label?: string;
      description?: string;
      weights?: QualityProfileWeights;
    }
  ) => void;
  onDraftWeightsChange?: ((weights: QualityProfileWeights) => void) | undefined;
  onCommitWeights?: (() => void) | undefined;
  onDraftTextChange?:
    ((field: "label" | "description", value: string) => void) | undefined;
  onCommitText?: (() => void) | undefined;
  onImmediateWeightsChange?:
    ((weights: QualityProfileWeights) => void) | undefined;
}

export function QualityProfileEditor({
  profile,
  canCreateMore,
  onDuplicate,
  onUpdateProfile,
  onDraftWeightsChange,
  onCommitWeights,
  onDraftTextChange,
  onCommitText,
  onImmediateWeightsChange,
}: QualityProfileEditorProps) {
  const [groupInput, setGroupInput] = useState("");
  const [keywordInput, setKeywordInput] = useState("");
  const groupInputRef = useRef<HTMLInputElement>(null);
  const keywordInputRef = useRef<HTMLInputElement>(null);

  const isReadOnly = profile.builtIn;

  const updateSliderWeights = (
    mutator: (draft: QualityProfileWeights) => void
  ) => {
    if (isReadOnly) return;
    const draft = cloneQualityProfileWeights(profile.weights);
    mutator(draft);
    if (onDraftWeightsChange) {
      onDraftWeightsChange(draft);
    } else {
      onUpdateProfile(profile.id, { weights: draft });
    }
  };

  const updateDiscreteWeights = (
    mutator: (draft: QualityProfileWeights) => void
  ) => {
    if (isReadOnly) return;
    const draft = cloneQualityProfileWeights(profile.weights);
    mutator(draft);
    if (onImmediateWeightsChange) {
      onImmediateWeightsChange(draft);
    } else {
      onUpdateProfile(profile.id, { weights: draft });
    }
  };

  const handleAddGroup = () => {
    const trimmed = groupInput.trim();
    if (!trimmed || isReadOnly) return;
    updateDiscreteWeights((draft) => {
      if (
        !draft.preferredGroups.some(
          (g) => g.toLowerCase() === trimmed.toLowerCase()
        )
      ) {
        draft.preferredGroups.push(trimmed);
      }
    });
    setGroupInput("");
  };

  const handleAddKeyword = () => {
    const trimmed = keywordInput.trim();
    if (!trimmed || isReadOnly) return;
    updateDiscreteWeights((draft) => {
      if (
        !draft.penalizedKeywords.some(
          (k) => k.toLowerCase() === trimmed.toLowerCase()
        )
      ) {
        draft.penalizedKeywords.push(trimmed);
      }
    });
    setKeywordInput("");
  };

  return (
    <ScrollableRegion
      aria-label={`${profile.label} quality profile weights`}
      className="rounded-xl border border-border/70 bg-secondary/15 p-3.5 space-y-4 md:max-h-[380px] md:overflow-y-auto"
    >
      {isReadOnly ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2">
          <p className="text-xs text-foreground/90">
            <span className="font-semibold">{profile.label}</span> is a built-in
            preset. Duplicate it to customize weights.
          </p>
          <Button
            type="button"
            size="sm"
            disabled={!canCreateMore}
            onClick={() => onDuplicate(profile.id)}
            className="h-7 px-2.5 text-xs rounded-full gap-1"
          >
            <Copy className="h-3 w-3" aria-hidden="true" />
            Duplicate to edit
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <FormField label="Profile name" density="compact">
            {({ id }) => (
              <Input
                id={id}
                size="sm"
                value={profile.label}
                placeholder="Profile name"
                onChange={(e) =>
                  onDraftTextChange
                    ? onDraftTextChange("label", e.target.value)
                    : onUpdateProfile(profile.id, { label: e.target.value })
                }
                onBlur={onCommitText}
                className="bg-background"
              />
            )}
          </FormField>
          <FormField label="Description" density="compact">
            {({ id }) => (
              <Input
                id={id}
                size="sm"
                value={profile.description}
                placeholder="Short description..."
                onChange={(e) =>
                  onDraftTextChange
                    ? onDraftTextChange("description", e.target.value)
                    : onUpdateProfile(profile.id, {
                        description: e.target.value,
                      })
                }
                onBlur={onCommitText}
                className="bg-background"
              />
            )}
          </FormField>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Resolution
          </h3>
          {(["2160p", "1080p", "720p", "480p"] as const).map((res) => (
            <QualityWeightSlider
              key={res}
              label={res}
              value={profile.weights.resolution[res]}
              disabled={isReadOnly}
              onChange={(v) =>
                updateSliderWeights((d) => {
                  d.resolution[res] = v;
                })
              }
              onCommit={onCommitWeights}
            />
          ))}
        </div>

        <div className="space-y-1.5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Source &amp; Freeleech
          </h3>
          {(["REMUX", "BluRay", "WEB-DL", "WEBRip"] as const).map((src) => (
            <QualityWeightSlider
              key={src}
              label={src}
              value={profile.weights.source[src]}
              disabled={isReadOnly}
              onChange={(v) =>
                updateSliderWeights((d) => {
                  d.source[src] = v;
                })
              }
              onCommit={onCommitWeights}
            />
          ))}
          <QualityWeightSlider
            label="Freeleech"
            value={profile.weights.freeleech}
            min={0}
            max={100}
            disabled={isReadOnly}
            onChange={(v) =>
              updateSliderWeights((d) => {
                d.freeleech = v;
              })
            }
            onCommit={onCommitWeights}
          />
        </div>

        <div className="space-y-1.5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Codec &amp; HDR
          </h3>
          {(["HEVC", "AV1", "x264"] as const).map((codec) => (
            <QualityWeightSlider
              key={codec}
              label={codec}
              value={profile.weights.videoCodec[codec]}
              disabled={isReadOnly}
              onChange={(v) =>
                updateSliderWeights((d) => {
                  d.videoCodec[codec] = v;
                })
              }
              onCommit={onCommitWeights}
            />
          ))}
          {(["DV", "HDR10+", "HDR"] as const).map((h) => (
            <QualityWeightSlider
              key={h}
              label={h}
              value={profile.weights.hdr[h]}
              disabled={isReadOnly}
              onChange={(v) =>
                updateSliderWeights((d) => {
                  d.hdr[h] = v;
                })
              }
              onCommit={onCommitWeights}
            />
          ))}
        </div>

        <div className="space-y-2">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Preferred Groups (+{profile.weights.preferredGroupBonus})
          </h3>
          <QualityWeightSlider
            label="Group bonus"
            value={profile.weights.preferredGroupBonus}
            min={0}
            max={100}
            disabled={isReadOnly}
            onChange={(v) =>
              updateSliderWeights((d) => {
                d.preferredGroupBonus = v;
              })
            }
            onCommit={onCommitWeights}
          />
          {!isReadOnly && (
            <div className="flex gap-1.5">
              <Input
                ref={groupInputRef}
                size="sm"
                value={groupInput}
                aria-label="Add preferred release group"
                placeholder="e.g. Framestor, NTb..."
                onChange={(e) => setGroupInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddGroup();
                  }
                }}
                className="h-7 text-xs bg-background"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleAddGroup}
                className="h-7 px-2 text-xs"
              >
                Add
              </Button>
            </div>
          )}
          <RemovableChipList
            items={profile.weights.preferredGroups}
            readOnly={isReadOnly}
            onRemove={(grp) =>
              updateDiscreteWeights((d) => {
                d.preferredGroups = d.preferredGroups.filter((g) => g !== grp);
              })
            }
            getRemoveAriaLabel={(grp) => `Remove preferred group ${grp}`}
            emptyText="No boosted groups"
            fallbackRef={groupInputRef}
            listClassName="flex flex-wrap gap-1"
            chipClassName="border border-badge-primary-soft-border bg-badge-primary-soft text-badge-primary-soft-foreground px-2 py-0.5 text-[11px] font-mono font-semibold"
            removeButtonClassName="hover:text-destructive"
          />

          <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground pt-1">
            Penalized Keywords ({profile.weights.penalizedKeywordPenalty})
          </h3>
          <QualityWeightSlider
            label="Keyword penalty"
            value={profile.weights.penalizedKeywordPenalty}
            min={-100}
            max={0}
            disabled={isReadOnly}
            onChange={(v) =>
              updateSliderWeights((d) => {
                d.penalizedKeywordPenalty = v;
              })
            }
            onCommit={onCommitWeights}
          />
          {!isReadOnly && (
            <div className="flex gap-1.5">
              <Input
                ref={keywordInputRef}
                size="sm"
                value={keywordInput}
                aria-label="Add penalized keyword"
                placeholder="e.g. CAM, HC, Dubbed..."
                onChange={(e) => setKeywordInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddKeyword();
                  }
                }}
                className="h-7 text-xs bg-background"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleAddKeyword}
                className="h-7 px-2 text-xs"
              >
                Add
              </Button>
            </div>
          )}
          <RemovableChipList
            items={profile.weights.penalizedKeywords}
            readOnly={isReadOnly}
            onRemove={(kw) =>
              updateDiscreteWeights((d) => {
                d.penalizedKeywords = d.penalizedKeywords.filter(
                  (k) => k !== kw
                );
              })
            }
            getRemoveAriaLabel={(kw) => `Remove penalized keyword ${kw}`}
            emptyText="No penalized keywords"
            fallbackRef={keywordInputRef}
            listClassName="flex flex-wrap gap-1"
            chipClassName="bg-destructive/10 text-destructive px-2 py-0.5 text-[11px] font-mono font-semibold"
            removeButtonClassName="hover:text-foreground"
          />
        </div>
      </div>

      <QualityProfileAdvancedWeights
        weights={profile.weights}
        isReadOnly={isReadOnly}
        onUpdateSliderWeights={updateSliderWeights}
        onUpdateDiscreteWeights={updateDiscreteWeights}
        onCommitWeights={onCommitWeights}
      />
    </ScrollableRegion>
  );
}
