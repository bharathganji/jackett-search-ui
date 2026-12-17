import { convertSizeToGB, formatRelativeAge } from "@/lib/searchUtils";
import type { JackettSearchResult } from "@/types/search";

function formatSeedTime(seconds: number): string {
  if (seconds < 3600) {
    return `${Math.max(1, Math.round(seconds / 60))}m`;
  }
  const hours = seconds / 3600;
  if (hours < 48) {
    return `${Math.round(hours)}h`;
  }
  const days = Math.round((hours / 24) * 10) / 10;
  return `${days}d`;
}

export interface TorrentStatsGridProps {
  activeMirror: JackettSearchResult;
  filesCount: number | null;
  minRatio: number | null;
  minSeedTime: number | null;
  description: string | null;
}

export function TorrentStatsGrid({
  activeMirror,
  filesCount,
  minRatio,
  minSeedTime,
  description,
}: TorrentStatsGridProps) {
  const relativeAge = formatRelativeAge(activeMirror.PublishDate);
  const formattedDate = activeMirror.PublishDate
    ? new Date(activeMirror.PublishDate).toLocaleString()
    : null;

  return (
    <>
      <dl className="grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
          <dt className="text-muted-foreground font-medium">
            Seeds / Leechers
          </dt>
          <dd className="mt-1 text-sm font-bold font-mono tabular-nums text-foreground">
            <span className="text-primary">{activeMirror.Seeders}</span>
            <span className="mx-1 text-muted-foreground">/</span>
            <span>{activeMirror.Leechers ?? "--"}</span>
          </dd>
        </div>
        <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
          <dt className="text-muted-foreground font-medium">Size</dt>
          <dd className="mt-1 text-sm font-bold font-mono tabular-nums text-foreground">
            {convertSizeToGB(activeMirror.Size)}
          </dd>
        </div>
        {formattedDate && (
          <div className="rounded-xl border border-border/60 bg-secondary/20 p-3 col-span-2">
            <dt className="text-muted-foreground font-medium">Published</dt>
            <dd className="mt-1 text-xs font-semibold text-foreground">
              {formattedDate}{" "}
              {relativeAge && (
                <span className="text-muted-foreground font-normal">
                  ({relativeAge})
                </span>
              )}
            </dd>
          </div>
        )}
        {activeMirror.Grabs !== null && activeMirror.Grabs !== undefined && (
          <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
            <dt className="text-muted-foreground font-medium">Grabs</dt>
            <dd className="mt-1 text-sm font-bold font-mono tabular-nums text-foreground">
              {activeMirror.Grabs.toLocaleString()}
            </dd>
          </div>
        )}
        {activeMirror.DownloadVolumeFactor !== null &&
          activeMirror.DownloadVolumeFactor !== undefined && (
            <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
              <dt className="text-muted-foreground font-medium">
                Volume Factors
              </dt>
              <dd className="mt-1 text-xs font-semibold font-mono text-foreground">
                DL: {activeMirror.DownloadVolumeFactor}x · UL:{" "}
                {activeMirror.UploadVolumeFactor ?? 1}x
              </dd>
            </div>
          )}
        {filesCount !== null && (
          <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
            <dt className="text-muted-foreground font-medium">Files</dt>
            <dd className="mt-1 text-sm font-bold font-mono tabular-nums text-foreground">
              {filesCount.toLocaleString()}
            </dd>
          </div>
        )}
        {minRatio !== null && (
          <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
            <dt className="text-muted-foreground font-medium">Minimum Ratio</dt>
            <dd className="mt-1 text-sm font-bold font-mono tabular-nums text-foreground">
              {minRatio}
            </dd>
          </div>
        )}
        {minSeedTime !== null && (
          <div className="rounded-xl border border-border/60 bg-secondary/20 p-3">
            <dt className="text-muted-foreground font-medium">Min Seed Time</dt>
            <dd className="mt-1 text-sm font-bold font-mono tabular-nums text-foreground">
              {formatSeedTime(minSeedTime)}
            </dd>
          </div>
        )}
      </dl>

      {description && (
        <div className="rounded-xl border border-border/60 bg-secondary/20 p-3 space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">
            Description
          </span>
          <p className="text-xs text-foreground/90 whitespace-pre-wrap break-words leading-relaxed">
            {description}
          </p>
        </div>
      )}
    </>
  );
}
