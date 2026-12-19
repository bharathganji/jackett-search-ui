import { useState } from "react";

import { Copy, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  type QualityProfile,
  type QualityProfileWeights,
  cloneQualityProfileWeights,
} from "@/lib/qualityProfiles";
import type { QualityPresetId } from "@/types/search";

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

function WeightSlider({
  label,
  value,
  min = -60,
  max = 80,
  disabled,
  onChange,
  onCommit,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  disabled: boolean;
  onChange: (next: number) => void;
  onCommit?: (() => void) | undefined;
}) {
  return (
    <label className="flex items-center justify-between gap-2 text-xs">
      <span className="text-foreground/85 font-medium w-24 shrink-0 truncate">
        {label}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={2}
        value={value}
        disabled={disabled}
        aria-label={`${label} weight`}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={onCommit}
        onTouchEnd={onCommit}
        onKeyUp={onCommit}
        onBlur={onCommit}
        className="flex-1 accent-primary cursor-pointer disabled:opacity-50"
      />
      <span className="w-10 text-right font-mono tabular-nums text-[11px] font-semibold text-muted-foreground">
        {value > 0 ? `+${value}` : value}
      </span>
    </label>
  );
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
    <div className="rounded-xl border border-border/70 bg-secondary/15 p-3.5 space-y-4 max-h-[380px] overflow-y-auto">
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
          <Input
            size="sm"
            value={profile.label}
            aria-label="Profile name"
            placeholder="Profile name"
            onChange={(e) =>
              onDraftTextChange
                ? onDraftTextChange("label", e.target.value)
                : onUpdateProfile(profile.id, { label: e.target.value })
            }
            onBlur={onCommitText}
            className="bg-background"
          />
          <Input
            size="sm"
            value={profile.description}
            aria-label="Profile description"
            placeholder="Short description..."
            onChange={(e) =>
              onDraftTextChange
                ? onDraftTextChange("description", e.target.value)
                : onUpdateProfile(profile.id, { description: e.target.value })
            }
            onBlur={onCommitText}
            className="bg-background"
          />
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Resolution
          </h4>
          {(["2160p", "1080p", "720p", "480p"] as const).map((res) => (
            <WeightSlider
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
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Source &amp; Freeleech
          </h4>
          {(["REMUX", "BluRay", "WEB-DL", "WEBRip"] as const).map((src) => (
            <WeightSlider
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
          <WeightSlider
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
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Codec &amp; HDR
          </h4>
          {(["HEVC", "AV1", "x264"] as const).map((codec) => (
            <WeightSlider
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
            <WeightSlider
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
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Preferred Groups (+{profile.weights.preferredGroupBonus})
          </h4>
          {!isReadOnly && (
            <div className="flex gap-1.5">
              <Input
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
          <div className="flex flex-wrap gap-1">
            {profile.weights.preferredGroups.length === 0 ? (
              <span className="text-[11px] text-muted-foreground">
                No boosted groups
              </span>
            ) : (
              profile.weights.preferredGroups.map((grp) => (
                <span
                  key={grp}
                  className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-2 py-0.5 text-[11px] font-mono font-semibold"
                >
                  {grp}
                  {!isReadOnly && (
                    <button
                      type="button"
                      aria-label={`Remove preferred group ${grp}`}
                      onClick={() =>
                        updateDiscreteWeights((d) => {
                          d.preferredGroups = d.preferredGroups.filter(
                            (g) => g !== grp
                          );
                        })
                      }
                      className="hover:text-destructive"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                </span>
              ))
            )}
          </div>

          <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground pt-1">
            Penalized Keywords ({profile.weights.penalizedKeywordPenalty})
          </h4>
          {!isReadOnly && (
            <div className="flex gap-1.5">
              <Input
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
          <div className="flex flex-wrap gap-1">
            {profile.weights.penalizedKeywords.length === 0 ? (
              <span className="text-[11px] text-muted-foreground">
                No penalized keywords
              </span>
            ) : (
              profile.weights.penalizedKeywords.map((kw) => (
                <span
                  key={kw}
                  className="inline-flex items-center gap-1 rounded-full bg-destructive/10 text-destructive px-2 py-0.5 text-[11px] font-mono font-semibold"
                >
                  {kw}
                  {!isReadOnly && (
                    <button
                      type="button"
                      aria-label={`Remove penalized keyword ${kw}`}
                      onClick={() =>
                        updateDiscreteWeights((d) => {
                          d.penalizedKeywords = d.penalizedKeywords.filter(
                            (k) => k !== kw
                          );
                        })
                      }
                      className="hover:text-foreground"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                </span>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
