import { Badge } from "@/components/ui/badge";
import type { DownloadTorrentItem } from "@/lib/api";
import {
  formatRatioLimitBadge,
  formatSeedTimeLimitBadge,
  formatSeedingDuration,
  formatSpeedCapBadge,
} from "@/lib/torrentLimits";

export interface QueueCardBadgesProps {
  item: DownloadTorrentItem;
}

export function QueueCardBadges({ item }: QueueCardBadgesProps) {
  const seedDuration = formatSeedingDuration(item.seeding_time);
  const hasDlCap =
    typeof item.download_limit === "number" && item.download_limit > 0;
  const hasUlCap =
    typeof item.upload_limit === "number" && item.upload_limit > 0;
  const hasRatioCap =
    typeof item.ratio_limit === "number" && item.ratio_limit > 0;
  const hasSeedTimeCap =
    typeof item.seeding_time_limit === "number" && item.seeding_time_limit > 0;

  return (
    <>
      {seedDuration && (
        <span className="font-mono tabular-nums" title="Total seeding duration">
          {seedDuration}
        </span>
      )}
      {item.sequential_download === true && (
        <Badge as="span" variant="info" className="text-[10px] px-1.5 py-0">
          Sequential
        </Badge>
      )}
      {item.first_last_piece_prio === true && (
        <Badge as="span" variant="info" className="text-[10px] px-1.5 py-0">
          First/Last
        </Badge>
      )}
      {hasDlCap && (
        <Badge
          as="span"
          variant="secondary"
          className="text-[10px] px-1.5 py-0 font-mono tabular-nums"
        >
          {formatSpeedCapBadge("DL cap", item.download_limit as number)}
        </Badge>
      )}
      {hasUlCap && (
        <Badge
          as="span"
          variant="secondary"
          className="text-[10px] px-1.5 py-0 font-mono tabular-nums"
        >
          {formatSpeedCapBadge("UL cap", item.upload_limit as number)}
        </Badge>
      )}
      {hasRatioCap && (
        <Badge
          as="span"
          variant="warningSoft"
          className="text-[10px] px-1.5 py-0 font-mono tabular-nums"
        >
          {formatRatioLimitBadge(item.ratio_limit as number)}
        </Badge>
      )}
      {hasSeedTimeCap && (
        <Badge
          as="span"
          variant="warningSoft"
          className="text-[10px] px-1.5 py-0 font-mono tabular-nums"
        >
          Seed time{" "}
          {formatSeedTimeLimitBadge(item.seeding_time_limit as number)}
        </Badge>
      )}
    </>
  );
}
