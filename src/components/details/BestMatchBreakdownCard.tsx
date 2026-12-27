import { useMemo } from "react";

import { Sparkles } from "lucide-react";

import {
  type QualityProfile,
  explainQualityProfileScore,
  formatScoreDelta,
} from "@/lib/qualityProfiles";
import type { JackettSearchResult } from "@/types/search";

interface BestMatchBreakdownCardProps {
  result: JackettSearchResult;
  profile: QualityProfile;
}

export function BestMatchBreakdownCard({
  result,
  profile,
}: BestMatchBreakdownCardProps) {
  const explanation = useMemo(
    () => explainQualityProfileScore(result, profile),
    [result, profile]
  );

  const roundedTotal = Math.round(explanation.total);
  const sortedFactors = useMemo(
    () =>
      [...explanation.factors].sort((a, b) => {
        if (a.delta >= 0 && b.delta < 0) return -1;
        if (a.delta < 0 && b.delta >= 0) return 1;
        return Math.abs(b.delta) - Math.abs(a.delta);
      }),
    [explanation.factors]
  );

  return (
    <section
      aria-label="Best Match score breakdown"
      className="rounded-xl border border-border/70 bg-secondary/20 p-3 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sparkles
            className="h-3.5 w-3.5 text-primary shrink-0"
            aria-hidden="true"
          />
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground truncate">
            Best Match · {profile.label}
          </h4>
        </div>
        <span
          className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-xs font-bold tabular-nums shrink-0 ${
            roundedTotal > 0
              ? "border-badge-primary-soft-border bg-badge-primary-soft text-badge-primary-soft-foreground"
              : roundedTotal < 0
                ? "border-destructive/30 bg-destructive/10 text-destructive"
                : "border-border/70 bg-secondary text-muted-foreground"
          }`}
        >
          {roundedTotal > 0 ? `+${roundedTotal}` : roundedTotal} pts
        </span>
      </div>

      {sortedFactors.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No active scoring factors matched this release.
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {sortedFactors.map((factor) => (
            <span
              key={factor.key}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                factor.delta > 0
                  ? "border-badge-success-soft-border bg-badge-success-soft text-badge-success-soft-foreground"
                  : "border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              <span>{factor.label}</span>
              <span className="font-mono tabular-nums font-bold">
                {formatScoreDelta(factor.delta)}
              </span>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
