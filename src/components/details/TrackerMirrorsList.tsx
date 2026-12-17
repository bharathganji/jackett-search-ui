import { Copy, Download, HardDriveDownload, Magnet } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buildProxiedTorrentUrl } from "@/lib/api";
import {
  formatRelativeAge,
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getRowId,
} from "@/lib/searchUtils";
import type { JackettSearchResult } from "@/types/search";

export interface TrackerMirrorsListProps {
  mirrors: JackettSearchResult[];
  selectedMirrorIndex: number;
  onSelectMirror: (index: number) => void;
  onCopy: (type: "magnet" | "source" | "infohash", content: string) => void;
  onSendToClient?: ((result: JackettSearchResult) => void) | undefined;
  activeClientName?: string | undefined;
}

export function TrackerMirrorsList({
  mirrors,
  selectedMirrorIndex,
  onSelectMirror,
  onCopy,
  onSendToClient,
  activeClientName,
}: TrackerMirrorsListProps) {
  if (mirrors.length <= 1) return null;

  return (
    <section
      aria-label={`Available Trackers (${mirrors.length})`}
      className="space-y-2"
    >
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Available Trackers ({mirrors.length})
        </h4>
        <span className="text-[11px] text-muted-foreground">
          Select a tracker to switch actions
        </span>
      </div>
      <div className="space-y-2">
        {mirrors.map((mirror, idx) => {
          const isMirrorSelected = idx === selectedMirrorIndex;
          const mirrorMagnet = getPrimaryMagnetUri(mirror);
          const mirrorDownload = getPrimaryDownloadLink(mirror);
          const mirrorProxiedDownload = mirrorDownload
            ? buildProxiedTorrentUrl(mirrorDownload, mirror.Title)
            : null;
          const mirrorAge = formatRelativeAge(mirror.PublishDate);
          const mirrorFl = mirror.DownloadVolumeFactor === 0;
          const mirrorHalf =
            mirror.DownloadVolumeFactor !== null &&
            mirror.DownloadVolumeFactor !== undefined &&
            mirror.DownloadVolumeFactor > 0 &&
            mirror.DownloadVolumeFactor < 1;

          return (
            <div
              key={`${getRowId(mirror)}-${idx}`}
              className={`rounded-xl border p-3 transition-colors ${
                isMirrorSelected
                  ? "border-primary bg-primary/5 shadow-xs"
                  : "border-border/60 bg-secondary/20 hover:border-border"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectMirror(idx)}
                  aria-pressed={isMirrorSelected}
                  className="text-left flex-1 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                >
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-foreground truncate">
                      {mirror.IndexerId}
                    </span>
                    {mirrorFl && (
                      <Badge
                        as="span"
                        variant="successSoft"
                        className="px-1.5 py-0 text-[10px]"
                      >
                        Freeleech
                      </Badge>
                    )}
                    {mirrorHalf && (
                      <Badge
                        as="span"
                        variant="warningSoft"
                        className="px-1.5 py-0 text-[10px]"
                      >
                        {Math.round((mirror.DownloadVolumeFactor ?? 0) * 100)}%
                        DL
                      </Badge>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono tabular-nums text-muted-foreground">
                    <span className="text-primary font-semibold">
                      {mirror.Seeders}
                    </span>{" "}
                    / {mirror.Leechers ?? "--"}
                    {mirrorAge ? ` · ${mirrorAge}` : ""}
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  {onSendToClient && (mirrorMagnet || mirrorDownload) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 rounded-full text-primary hover:bg-primary/10"
                      aria-label={`Send ${mirror.IndexerId} mirror to ${activeClientName ?? "download client"}`}
                      onClick={() => onSendToClient(mirror)}
                    >
                      <HardDriveDownload
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                    </Button>
                  )}
                  {mirrorMagnet && (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
                        aria-label={`Copy magnet from ${mirror.IndexerId}`}
                        onClick={() => onCopy("magnet", mirrorMagnet)}
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        asChild
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 rounded-full text-muted-foreground hover:text-primary"
                      >
                        <a
                          href={mirrorMagnet}
                          aria-label={`Open magnet from ${mirror.IndexerId}`}
                        >
                          <Magnet className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </Button>
                    </>
                  )}
                  {mirrorProxiedDownload && (
                    <Button
                      asChild
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
                    >
                      <a
                        href={mirrorProxiedDownload}
                        download
                        aria-label={`Download torrent from ${mirror.IndexerId}`}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
