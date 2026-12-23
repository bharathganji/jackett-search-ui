import { Badge } from "@/components/ui/badge";
import type { LiveStatusBadge } from "@/lib/downloadStatus";
import type { ParsedReleaseInfo } from "@/lib/releaseParser";
import type { JackettSearchResult } from "@/types/search";

interface TorrentDetailsOverviewHeroProps {
  activeMirror: JackettSearchResult;
  posterUrl: string | null;
  posterFailed: boolean;
  onPosterError: () => void;
  trackerType: string | null;
  parsed: ParsedReleaseInfo;
  liveStatus: LiveStatusBadge | null;
  isFreeleech: boolean;
  isHalfLeech: boolean;
  onFilterReleaseGroup?: ((group: string) => void) | undefined;
  onClose: () => void;
}

export function TorrentDetailsOverviewHero({
  activeMirror,
  posterUrl,
  posterFailed,
  onPosterError,
  trackerType,
  parsed,
  liveStatus,
  isFreeleech,
  isHalfLeech,
  onFilterReleaseGroup,
  onClose,
}: TorrentDetailsOverviewHeroProps) {
  return (
    <div className="flex gap-3.5 items-start">
      {posterUrl && !posterFailed && (
        <img
          src={posterUrl}
          alt={`Poster for ${activeMirror.Title}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={onPosterError}
          className="w-20 h-28 object-cover rounded-lg border border-border/60 shrink-0 bg-secondary/40"
        />
      )}
      <div className="space-y-2 min-w-0 flex-1">
        <h3 className="text-base font-bold text-foreground leading-snug break-words">
          {activeMirror.Title}
        </h3>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="secondary" className="text-xs font-semibold">
            {activeMirror.IndexerId}
          </Badge>
          {trackerType && (
            <Badge variant="outline" className="text-[11px] capitalize">
              {trackerType}
            </Badge>
          )}
          {activeMirror.CategoryDesc && (
            <Badge variant="outline" className="text-xs">
              {activeMirror.CategoryDesc}
            </Badge>
          )}
          {activeMirror.Year && (
            <Badge variant="outline" className="text-xs font-mono">
              {activeMirror.Year}
            </Badge>
          )}
          {parsed.badges.map((badge) => (
            <Badge key={badge} variant="info" className="text-[10px] font-mono">
              {badge}
            </Badge>
          ))}
          {parsed.releaseGroup &&
            (onFilterReleaseGroup ? (
              <button
                type="button"
                onClick={() => {
                  onFilterReleaseGroup(parsed.releaseGroup!);
                  onClose();
                }}
                title={`Filter results by group ${parsed.releaseGroup}`}
                className="target-min-hit inline-flex items-center justify-center min-h-6 min-w-6 rounded-md border border-control-border bg-secondary/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground/85 hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
              >
                -{parsed.releaseGroup}
              </button>
            ) : (
              <Badge variant="outline" className="text-[10px] font-mono">
                -{parsed.releaseGroup}
              </Badge>
            ))}
          {liveStatus && (
            <Badge
              variant={
                liveStatus.tone === "success"
                  ? "successSoft"
                  : liveStatus.tone === "info"
                    ? "info"
                    : "secondary"
              }
              className="text-[10px] font-mono"
              title={liveStatus.title}
            >
              {liveStatus.label}
            </Badge>
          )}
          {isFreeleech && (
            <Badge variant="success" className="text-xs">
              Freeleech
            </Badge>
          )}
          {isHalfLeech && (
            <Badge variant="warning" className="text-xs">
              {Math.round((activeMirror.DownloadVolumeFactor ?? 0) * 100)}% DL
            </Badge>
          )}
          {activeMirror.UploadVolumeFactor &&
            activeMirror.UploadVolumeFactor > 1 && (
              <Badge
                variant="outline"
                className="text-xs text-primary border-primary/40"
              >
                {activeMirror.UploadVolumeFactor}x Upload
              </Badge>
            )}
        </div>
      </div>
    </div>
  );
}
