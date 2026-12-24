import { Ban } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { LiveStatusBadge } from "@/lib/downloadStatus";

interface ResultMetadataBadgesProps {
  badges: string[];
  editions?: string[] | undefined;
  audioFlags?: string[] | undefined;
  languages?: string[] | undefined;
  releaseGroup: string | null;
  isFreeleech: boolean;
  liveStatus: LiveStatusBadge | null;
  onBadgeClick?: ((badge: string, altKey: boolean) => void) | undefined;
  onReleaseGroupClick?: ((group: string, altKey: boolean) => void) | undefined;
  onBlockReleaseGroup?: ((group: string) => void) | undefined;
}

export function ResultMetadataBadges({
  badges,
  editions,
  audioFlags,
  languages,
  releaseGroup,
  isFreeleech,
  liveStatus,
  onBadgeClick,
  onReleaseGroupClick,
  onBlockReleaseGroup,
}: ResultMetadataBadgesProps) {
  const extraBadges = [
    ...(editions ?? []).slice(0, 2),
    ...(audioFlags ?? []).slice(0, 2),
    ...(languages ?? []).slice(0, 2),
  ];
  return (
    <>
      {badges.map((badge) =>
        onBadgeClick ? (
          <button
            key={badge}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onBadgeClick(badge, e.altKey);
            }}
            title={`Filter by ${badge} · Alt+click to exclude`}
            className="target-min-hit inline-flex items-center justify-center min-h-6 min-w-6 rounded-md border border-control-border-info bg-badge-info px-1.5 py-0 font-mono text-[10px] font-semibold text-badge-info-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors cursor-pointer"
          >
            {badge}
          </button>
        ) : (
          <Badge
            key={badge}
            as="span"
            variant="info"
            className="px-1.5 py-0 font-mono text-[10px]"
          >
            {badge}
          </Badge>
        )
      )}
      {extraBadges.map((badge) =>
        onBadgeClick ? (
          <button
            key={`meta-${badge}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onBadgeClick(badge, e.altKey);
            }}
            title={`Filter by ${badge} · Alt+click to exclude`}
            className="target-min-hit inline-flex items-center justify-center min-h-6 min-w-6 rounded-md border border-control-border bg-secondary/70 px-1.5 py-0 font-mono text-[10px] font-semibold text-foreground/85 hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors cursor-pointer"
          >
            {badge}
          </button>
        ) : (
          <Badge
            key={`meta-${badge}`}
            as="span"
            variant="secondary"
            className="px-1.5 py-0 font-mono text-[10px]"
          >
            {badge}
          </Badge>
        )
      )}
      {releaseGroup && (
        <span className="ui-split-pill">
          {onReleaseGroupClick ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onReleaseGroupClick(releaseGroup, e.altKey);
              }}
              title={`Filter by group ${releaseGroup} · Alt+click to exclude`}
              className={`ui-split-pill-action border border-control-border bg-secondary/70 px-1.5 py-0 font-mono text-[10px] font-semibold text-foreground/85 hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors cursor-pointer ${
                onBlockReleaseGroup ? "rounded-l-md border-r-0" : "rounded-md"
              }`}
            >
              -{releaseGroup}
            </button>
          ) : (
            <span
              className={`inline-flex items-center min-h-6 border border-border/70 bg-secondary/70 px-1.5 py-0 font-mono text-[10px] font-semibold text-foreground/85 ${
                onBlockReleaseGroup ? "rounded-l-md border-r-0" : "rounded-md"
              }`}
            >
              -{releaseGroup}
            </span>
          )}
          {onBlockReleaseGroup && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onBlockReleaseGroup(releaseGroup);
              }}
              aria-label={`Block group ${releaseGroup} globally`}
              title={`Block ${releaseGroup} globally`}
              className="ui-split-pill-action rounded-r-md border border-control-border bg-secondary/50 px-1 text-muted-foreground hover:bg-destructive hover:text-destructive-foreground hover:border-destructive transition-colors cursor-pointer"
            >
              <Ban className="h-2.5 w-2.5" aria-hidden="true" />
            </button>
          )}
        </span>
      )}
      {isFreeleech && (
        <Badge
          as="span"
          variant="successSoft"
          className="px-1.5 py-0 text-[10px]"
        >
          Freeleech
        </Badge>
      )}
      {liveStatus && (
        <Badge
          as="span"
          variant={
            liveStatus.tone === "success"
              ? "successSoft"
              : liveStatus.tone === "info"
                ? "info"
                : "secondary"
          }
          className="px-1.5 py-0 font-mono text-[10px]"
          title={liveStatus.title}
        >
          {liveStatus.label}
        </Badge>
      )}
    </>
  );
}
