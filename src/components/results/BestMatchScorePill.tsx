import {
  type RefObject,
  memo,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";

import { Sparkles, X } from "lucide-react";

import { PopoverDialog } from "@/components/ui/popover-dialog";
import { ScrollableRegion } from "@/components/ui/scrollable-region";
import {
  type PreparedQualityProfileTerms,
  type QualityProfile,
  explainQualityProfileScore,
  formatScoreDelta,
  scoreResultForQualityProfile,
} from "@/lib/qualityProfiles";
import type { JackettSearchResult } from "@/types/search";

interface BestMatchScorePillProps {
  result: JackettSearchResult;
  profile: QualityProfile;
  preparedTerms?: PreparedQualityProfileTerms | undefined;
}

interface BestMatchScoreBreakdownPopoverProps {
  result: JackettSearchResult;
  profile: QualityProfile;
  preparedTerms?: PreparedQualityProfileTerms | undefined;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}

function BestMatchScoreBreakdownPopover({
  result,
  profile,
  preparedTerms,
  triggerRef,
  onClose,
}: BestMatchScoreBreakdownPopoverProps) {
  const explanation = useMemo(
    () => explainQualityProfileScore(result, profile, preparedTerms),
    [result, profile, preparedTerms]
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
    <PopoverDialog
      open
      onClose={onClose}
      triggerRef={triggerRef}
      placement="auto"
      ariaLabel={`Best Match score breakdown for ${result.Title}`}
      className="z-50 w-64 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2 mb-2">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate">
            {profile.label}
          </p>
          <p className="text-xs font-bold font-mono tabular-nums text-foreground">
            Total: {roundedTotal > 0 ? `+${roundedTotal}` : roundedTotal} pts
          </p>
        </div>
        <button
          type="button"
          aria-label="Close score breakdown"
          onClick={onClose}
          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {sortedFactors.length === 0 ? (
        <p className="text-[11px] text-muted-foreground">
          No active scoring factors matched this release.
        </p>
      ) : (
        <ScrollableRegion
          as="ul"
          aria-label="Score breakdown factors"
          className="space-y-1 max-h-52 overflow-y-auto pr-0.5"
        >
          {sortedFactors.map((factor) => (
            <li
              key={factor.key}
              className="flex items-center justify-between gap-2 text-[11px]"
            >
              <span className="truncate text-foreground/85">
                {factor.label}
              </span>
              <span
                className={`font-mono tabular-nums font-semibold shrink-0 ${
                  factor.delta > 0 ? "text-badge-success" : "text-destructive"
                }`}
              >
                {formatScoreDelta(factor.delta)}
              </span>
            </li>
          ))}
        </ScrollableRegion>
      )}
    </PopoverDialog>
  );
}

export const BestMatchScorePill = memo(function BestMatchScorePill({
  result,
  profile,
  preparedTerms,
}: BestMatchScorePillProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const roundedTotal = useMemo(
    () =>
      Math.round(scoreResultForQualityProfile(result, profile, preparedTerms)),
    [result, profile, preparedTerms]
  );

  const handleClose = useCallback(() => {
    setOpen(false);
  }, []);

  const toneClass =
    roundedTotal > 0
      ? "border-badge-primary-soft-border bg-badge-primary-soft text-badge-primary-soft-foreground hover:bg-badge-primary-soft-hover"
      : roundedTotal < 0
        ? "border-control-border-destructive bg-badge-destructive-soft text-badge-destructive-soft-foreground hover:bg-badge-destructive-soft-hover"
        : "border-control-border bg-secondary/70 text-muted-foreground hover:bg-secondary";

  return (
    <span
      className="relative inline-flex items-center"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Best Match score ${roundedTotal} points for ${profile.label}. Click for breakdown.`}
        title={`Best Match (${profile.label}): ${roundedTotal} pts — click for breakdown`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`target-min-hit inline-flex items-center gap-1 min-h-5 rounded-full border px-1.5 py-0 font-mono text-[10px] font-bold tabular-nums transition-colors cursor-pointer ${toneClass}`}
      >
        <Sparkles className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
        <span>{roundedTotal}</span>
      </button>

      {open && (
        <BestMatchScoreBreakdownPopover
          result={result}
          profile={profile}
          preparedTerms={preparedTerms}
          triggerRef={triggerRef}
          onClose={handleClose}
        />
      )}
    </span>
  );
});
