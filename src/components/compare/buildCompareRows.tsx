import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { type CompareWinners, formatSeedTimeShort } from "@/lib/compareUtils";
import type { QualityProfile } from "@/lib/qualityProfiles";
import {
  convertSizeToGB,
  formatRelativeAge,
  getParsedRelease,
} from "@/lib/searchUtils";
import type { JackettSearchResult } from "@/types/search";

import { CompareFilesCell } from "./CompareFilesCell";
import { CompareMirrorSelector } from "./CompareMirrorSelector";

export interface CompareColumnInfo {
  key: string;
  base: JackettSearchResult;
  mirrors: JackettSearchResult[];
  mirrorIndex: number;
  active: JackettSearchResult;
}

export interface CompareRowSpec {
  id: string;
  label: string;
  comparableValues: string[];
  renderCell: (item: JackettSearchResult, idx: number) => ReactNode;
  isWinner?: (idx: number) => boolean;
}

function formatVolumeFactor(result: JackettSearchResult): string {
  const dl = result.DownloadVolumeFactor;
  const ul = result.UploadVolumeFactor;
  if (dl === 0) {
    return ul && ul > 1 ? `Freeleech · ${ul}x UL` : "Freeleech";
  }
  if (dl !== null && dl !== undefined) {
    const dlLabel = dl < 1 ? `${Math.round(dl * 100)}% DL` : `${dl}x DL`;
    return ul && ul > 1 ? `${dlLabel} · ${ul}x UL` : dlLabel;
  }
  return "--";
}

export function buildCompareRows({
  activeItems,
  resolvedColumns,
  winners,
  activeQualityProfile,
  profileScores,
  onSelectMirror,
}: {
  activeItems: JackettSearchResult[];
  resolvedColumns: CompareColumnInfo[];
  winners: CompareWinners;
  activeQualityProfile?: QualityProfile | undefined;
  profileScores: number[] | null;
  onSelectMirror: (key: string, nextIdx: number) => void;
}): CompareRowSpec[] {
  const rows: CompareRowSpec[] = [];

  if (activeQualityProfile && profileScores) {
    rows.push({
      id: "profileScore",
      label: `Score (${activeQualityProfile.shortLabel || activeQualityProfile.label})`,
      comparableValues: profileScores.map((s) => String(s)),
      isWinner: (idx) => winners.profileScore.has(idx),
      renderCell: (_item, idx) => {
        const score = profileScores[idx] ?? 0;
        return (
          <span className="font-mono tabular-nums font-bold text-primary">
            {score > 0 ? `+${score}` : score} pts
          </span>
        );
      },
    });
  }

  rows.push(
    {
      id: "seeds",
      label: "Seeds / Leechers",
      comparableValues: activeItems.map(
        (item) => `${item.Seeders}/${item.Leechers ?? "--"}`
      ),
      isWinner: (idx) => winners.seeds.has(idx),
      renderCell: (item) => (
        <span className="font-mono tabular-nums">
          <span className="font-bold text-primary">{item.Seeders}</span>
          <span className="mx-1 text-muted-foreground">/</span>
          <span className="text-muted-foreground">{item.Leechers ?? "--"}</span>
        </span>
      ),
    },
    {
      id: "size",
      label: "Size",
      comparableValues: activeItems.map((item) => convertSizeToGB(item.Size)),
      isWinner: (idx) => winners.size.has(idx),
      renderCell: (item) => (
        <span className="font-mono tabular-nums font-semibold text-foreground">
          {convertSizeToGB(item.Size)}
        </span>
      ),
    },
    {
      id: "age",
      label: "Age",
      comparableValues: activeItems.map(
        (item) => formatRelativeAge(item.PublishDate) ?? "--"
      ),
      isWinner: (idx) => winners.age.has(idx),
      renderCell: (item) => (
        <span className="font-mono tabular-nums text-muted-foreground">
          {formatRelativeAge(item.PublishDate) ?? "--"}
        </span>
      ),
    },
    {
      id: "grabs",
      label: "Grabs",
      comparableValues: activeItems.map((item) =>
        item.Grabs !== null && item.Grabs !== undefined
          ? String(item.Grabs)
          : "--"
      ),
      isWinner: (idx) => winners.grabs.has(idx),
      renderCell: (item) => (
        <span className="font-mono tabular-nums text-muted-foreground">
          {item.Grabs !== null && item.Grabs !== undefined
            ? item.Grabs.toLocaleString()
            : "--"}
        </span>
      ),
    },
    {
      id: "volume",
      label: "Volume Factors",
      comparableValues: activeItems.map((item) => formatVolumeFactor(item)),
      isWinner: (idx) => winners.volume.has(idx),
      renderCell: (item) =>
        item.DownloadVolumeFactor === 0 ? (
          <Badge variant="success" className="text-[11px]">
            {formatVolumeFactor(item)}
          </Badge>
        ) : (
          <span className="text-muted-foreground font-mono">
            {formatVolumeFactor(item)}
          </span>
        ),
    },
    {
      id: "minRatio",
      label: "Minimum Ratio",
      comparableValues: activeItems.map((item) =>
        item.MinimumRatio !== null && item.MinimumRatio !== undefined
          ? String(item.MinimumRatio)
          : "--"
      ),
      isWinner: (idx) => winners.minRatio.has(idx),
      renderCell: (item) => (
        <span className="font-mono tabular-nums text-muted-foreground">
          {item.MinimumRatio !== null && item.MinimumRatio !== undefined
            ? item.MinimumRatio
            : "--"}
        </span>
      ),
    },
    {
      id: "minSeedTime",
      label: "Min Seed Time",
      comparableValues: activeItems.map((item) =>
        formatSeedTimeShort(item.MinimumSeedTime)
      ),
      isWinner: (idx) => winners.minSeedTime.has(idx),
      renderCell: (item) => (
        <span className="font-mono tabular-nums text-muted-foreground">
          {formatSeedTimeShort(item.MinimumSeedTime)}
        </span>
      ),
    },
    {
      id: "files",
      label: "Files",
      comparableValues: activeItems.map((item) =>
        item.Files !== null && item.Files !== undefined
          ? String(item.Files)
          : "--"
      ),
      renderCell: (item) => <CompareFilesCell item={item} />,
    },
    {
      id: "releaseGroup",
      label: "Release Group",
      comparableValues: activeItems.map(
        (item) => getParsedRelease(item).releaseGroup ?? "--"
      ),
      renderCell: (item) => (
        <span className="font-mono text-foreground/90">
          {getParsedRelease(item).releaseGroup ?? "--"}
        </span>
      ),
    },
    {
      id: "indexer",
      label: "Indexer",
      comparableValues: activeItems.map((item) => item.IndexerId),
      renderCell: (_item, idx) => {
        const col = resolvedColumns[idx]!;
        return (
          <CompareMirrorSelector
            mirrors={col.mirrors}
            selectedIndex={col.mirrorIndex}
            itemTitle={col.active.Title}
            onSelect={(nextIdx) => onSelectMirror(col.key, nextIdx)}
          />
        );
      },
    },
    {
      id: "tags",
      label: "Release Tags",
      comparableValues: activeItems.map((item) =>
        getParsedRelease(item).badges.join("|")
      ),
      renderCell: (item) => {
        const parsed = getParsedRelease(item);
        return parsed.badges.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {parsed.badges.map((badge) => (
              <span
                key={badge}
                className="px-1.5 py-0.5 rounded bg-secondary text-[10px] font-semibold text-foreground/90"
              >
                {badge}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-muted-foreground">--</span>
        );
      },
    }
  );

  return rows;
}
