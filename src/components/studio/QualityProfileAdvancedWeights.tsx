import { ChevronDown, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  type QualityProfileWeights,
  type QualitySizeBandRule,
  formatSizeBandLabel,
} from "@/lib/qualityProfiles";
import { RELEASE_LANGUAGE_OPTIONS } from "@/lib/releaseParser";

import { QualityWeightSlider } from "./QualityWeightSlider";

const MAX_SIZE_BANDS = 6;

interface QualityProfileAdvancedWeightsProps {
  weights: QualityProfileWeights;
  isReadOnly: boolean;
  onUpdateSliderWeights: (
    mutator: (draft: QualityProfileWeights) => void
  ) => void;
  onUpdateDiscreteWeights: (
    mutator: (draft: QualityProfileWeights) => void
  ) => void;
  onCommitWeights?: (() => void) | undefined;
}

function parseOptionalGb(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return undefined;
  return parsed;
}

export function QualityProfileAdvancedWeights({
  weights,
  isReadOnly,
  onUpdateSliderWeights,
  onUpdateDiscreteWeights,
  onCommitWeights,
}: QualityProfileAdvancedWeightsProps) {
  const handleAddSizeBand = () => {
    if (isReadOnly || weights.sizeBands.length >= MAX_SIZE_BANDS) return;
    onUpdateDiscreteWeights((d) => {
      d.sizeBands.push({ minGb: 0, maxGb: 10, weight: 0 });
    });
  };

  const handleUpdateBand = (
    index: number,
    updater: (band: QualitySizeBandRule) => QualitySizeBandRule
  ) => {
    if (isReadOnly) return;
    onUpdateDiscreteWeights((d) => {
      const current = d.sizeBands[index];
      if (!current) return;
      d.sizeBands[index] = updater({ ...current });
    });
  };

  const handleRemoveBand = (index: number) => {
    if (isReadOnly) return;
    onUpdateDiscreteWeights((d) => {
      d.sizeBands.splice(index, 1);
    });
  };

  return (
    <details className="group rounded-lg border border-border/70 bg-background/60">
      <summary className="flex items-center justify-between gap-2 px-3 py-2 text-xs font-bold uppercase tracking-wider text-muted-foreground cursor-pointer select-none list-none hover:text-foreground">
        <span>
          Advanced Weights (Audio, Editions, Languages, Sources, Tracker, Size
          Bands)
        </span>
        <ChevronDown
          className="h-3.5 w-3.5 transition-transform group-open:rotate-180 shrink-0"
          aria-hidden="true"
        />
      </summary>

      <div className="border-t border-border/60 p-3 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Audio
            </h4>
            {(["Atmos", "TrueHD", "DTS-HD MA", "DTS-HD"] as const).map(
              (audio) => (
                <QualityWeightSlider
                  key={audio}
                  label={audio}
                  value={weights.audio[audio]}
                  disabled={isReadOnly}
                  onChange={(v) =>
                    onUpdateSliderWeights((d) => {
                      d.audio[audio] = v;
                    })
                  }
                  onCommit={onCommitWeights}
                />
              )
            )}
          </div>

          <div className="space-y-1.5">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Lower-Tier Sources
            </h4>
            {(["HDTV", "DVDRip", "CAM"] as const).map((src) => (
              <QualityWeightSlider
                key={src}
                label={src}
                value={weights.source[src]}
                disabled={isReadOnly}
                onChange={(v) =>
                  onUpdateSliderWeights((d) => {
                    d.source[src] = v;
                  })
                }
                onCommit={onCommitWeights}
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Editions
            </h4>
            {(
              [
                "PROPER",
                "REPACK",
                "Extended",
                "Remastered",
                "IMAX",
                "Internal",
              ] as const
            ).map((ed) => (
              <QualityWeightSlider
                key={ed}
                label={ed}
                value={weights.editions[ed]}
                disabled={isReadOnly}
                onChange={(v) =>
                  onUpdateSliderWeights((d) => {
                    d.editions[ed] = v;
                  })
                }
                onCommit={onCommitWeights}
              />
            ))}
          </div>

          <div className="space-y-2">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Audio Tracks &amp; Languages
            </h4>
            {(["DUAL", "MULTI"] as const).map((flag) => (
              <QualityWeightSlider
                key={flag}
                label={flag}
                value={weights.audioFlags[flag]}
                disabled={isReadOnly}
                onChange={(v) =>
                  onUpdateSliderWeights((d) => {
                    d.audioFlags[flag] = v;
                  })
                }
                onCommit={onCommitWeights}
              />
            ))}
            <QualityWeightSlider
              label="Preferred language"
              value={weights.preferredLanguageBonus}
              min={-50}
              max={50}
              disabled={isReadOnly}
              onChange={(v) =>
                onUpdateSliderWeights((d) => {
                  d.preferredLanguageBonus = v;
                })
              }
              onCommit={onCommitWeights}
            />
            <div className="flex flex-wrap gap-1 pt-0.5">
              {RELEASE_LANGUAGE_OPTIONS.map((lang) => {
                const active = weights.preferredLanguages.includes(lang);
                return (
                  <button
                    key={lang}
                    type="button"
                    disabled={isReadOnly}
                    aria-pressed={active}
                    onClick={() =>
                      onUpdateDiscreteWeights((d) => {
                        d.preferredLanguages = active
                          ? d.preferredLanguages.filter((l) => l !== lang)
                          : [...d.preferredLanguages, lang];
                      })
                    }
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border transition-colors ${
                      active
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-muted-foreground border-control-border hover:text-foreground"
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Tracker Bonuses
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
            <QualityWeightSlider
              label="Half-leech"
              value={weights.halfLeech}
              min={0}
              max={100}
              disabled={isReadOnly}
              onChange={(v) =>
                onUpdateSliderWeights((d) => {
                  d.halfLeech = v;
                })
              }
              onCommit={onCommitWeights}
            />
            <QualityWeightSlider
              label="Upload cap"
              value={weights.uploadMultiplierCap}
              min={0}
              max={100}
              disabled={isReadOnly}
              onChange={(v) =>
                onUpdateSliderWeights((d) => {
                  d.uploadMultiplierCap = v;
                })
              }
              onCommit={onCommitWeights}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Size Bands ({weights.sizeBands.length}/{MAX_SIZE_BANDS})
            </h4>
            {!isReadOnly && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={weights.sizeBands.length >= MAX_SIZE_BANDS}
                onClick={handleAddSizeBand}
                className="h-6 px-2 text-[11px] rounded-full gap-1"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                Add size band
              </Button>
            )}
          </div>

          {weights.sizeBands.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No size band rules configured.
            </p>
          ) : (
            <ul className="space-y-2">
              {weights.sizeBands.map((band, index) => (
                <li
                  key={`band-${index}`}
                  className="rounded-lg border border-border/60 bg-secondary/20 p-2 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-semibold text-foreground/85">
                      Rule {index + 1}: {formatSizeBandLabel(band)}
                    </span>
                    {!isReadOnly && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="minIcon"
                        aria-label={`Remove size band ${index + 1}`}
                        onClick={() => handleRemoveBand(index)}
                        className="h-6 w-6 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-center">
                    <label className="flex flex-col gap-0.5 text-[10px] text-muted-foreground">
                      <span>Min GB</span>
                      <Input
                        type="number"
                        min={0}
                        step={0.5}
                        size="sm"
                        disabled={isReadOnly}
                        aria-label={`Size band ${index + 1} min GB`}
                        value={band.minGb ?? ""}
                        placeholder="Any"
                        onChange={(e) =>
                          handleUpdateBand(index, (next) => {
                            const val = parseOptionalGb(e.target.value);
                            if (val === undefined) {
                              delete next.minGb;
                            } else {
                              next.minGb = val;
                            }
                            return next;
                          })
                        }
                        className="h-7 text-xs bg-background font-mono"
                      />
                    </label>

                    <label className="flex flex-col gap-0.5 text-[10px] text-muted-foreground">
                      <span>Max GB</span>
                      <Input
                        type="number"
                        min={0}
                        step={0.5}
                        size="sm"
                        disabled={isReadOnly}
                        aria-label={`Size band ${index + 1} max GB`}
                        value={band.maxGb ?? ""}
                        placeholder="Any"
                        onChange={(e) =>
                          handleUpdateBand(index, (next) => {
                            const val = parseOptionalGb(e.target.value);
                            if (val === undefined) {
                              delete next.maxGb;
                            } else {
                              next.maxGb = val;
                            }
                            return next;
                          })
                        }
                        className="h-7 text-xs bg-background font-mono"
                      />
                    </label>

                    <label className="flex items-center gap-1.5 text-[11px] text-foreground/80 pt-3">
                      <input
                        type="checkbox"
                        disabled={isReadOnly}
                        checked={Boolean(band.minExclusive)}
                        onChange={(e) =>
                          handleUpdateBand(index, (next) => {
                            if (e.target.checked) {
                              next.minExclusive = true;
                            } else {
                              delete next.minExclusive;
                            }
                            return next;
                          })
                        }
                      />
                      <span>Strict &gt; min</span>
                    </label>

                    <label className="flex flex-col gap-0.5 text-[10px] text-muted-foreground">
                      <span>Weight</span>
                      <Input
                        type="number"
                        min={-100}
                        max={100}
                        step={2}
                        size="sm"
                        disabled={isReadOnly}
                        aria-label={`Size band ${index + 1} weight`}
                        value={band.weight}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          if (!Number.isFinite(parsed)) return;
                          handleUpdateBand(index, (next) => ({
                            ...next,
                            weight: Math.max(
                              -100,
                              Math.min(100, Math.round(parsed))
                            ),
                          }));
                        }}
                        className="h-7 text-xs bg-background font-mono"
                      />
                    </label>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </details>
  );
}
