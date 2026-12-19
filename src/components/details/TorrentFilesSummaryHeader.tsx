import { AlertTriangle, Lock, Unlock } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  type TorrentInspectResponse,
  formatBytesCompact,
} from "@/lib/torrentInspectApi";

interface TorrentFilesSummaryHeaderProps {
  data: TorrentInspectResponse;
}

export function TorrentFilesSummaryHeader({
  data,
}: TorrentFilesSummaryHeaderProps) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border/60 bg-secondary/20 p-2.5 text-[11px]">
        <Badge
          variant={data.is_private ? "warningSoft" : "secondary"}
          className="text-[10px] gap-1"
        >
          {data.is_private ? (
            <Lock className="h-2.5 w-2.5" aria-hidden="true" />
          ) : (
            <Unlock className="h-2.5 w-2.5" aria-hidden="true" />
          )}
          {data.is_private ? "Private" : "Public"}
        </Badge>
        <Badge variant="outline" className="text-[10px] font-mono">
          {data.total_files} file{data.total_files === 1 ? "" : "s"} ·{" "}
          {formatBytesCompact(data.total_size)}
        </Badge>
        {data.trackers.length > 0 && (
          <Badge variant="outline" className="text-[10px] font-mono">
            {data.trackers.length} tracker
            {data.trackers.length === 1 ? "" : "s"}
          </Badge>
        )}
        {data.piece_length && data.piece_count && (
          <Badge variant="outline" className="text-[10px] font-mono">
            {data.piece_count} × {formatBytesCompact(data.piece_length)}
          </Badge>
        )}
        {data.comment && (
          <p className="w-full text-[11px] text-muted-foreground break-words pt-1 border-t border-border/40">
            {data.comment}
          </p>
        )}
      </div>

      {data.suspicious_files.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 space-y-1.5 text-xs text-destructive"
        >
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Suspicious executable file
              {data.suspicious_files.length === 1 ? "" : "s"} detected (
              {data.suspicious_files.length})
            </span>
          </div>
          <ul className="list-disc pl-5 space-y-0.5 font-mono text-[11px]">
            {data.suspicious_files.slice(0, 5).map((path) => (
              <li key={path} className="break-all">
                {path}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
