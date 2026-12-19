import { Select } from "@/components/ui/select";
import type { JackettSearchResult } from "@/types/search";

interface CompareMirrorSelectorProps {
  mirrors: JackettSearchResult[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  itemTitle: string;
}

export function CompareMirrorSelector({
  mirrors,
  selectedIndex,
  onSelect,
  itemTitle,
}: CompareMirrorSelectorProps) {
  const active = mirrors[selectedIndex] ?? mirrors[0];
  if (!active) return <span className="text-muted-foreground">--</span>;

  if (mirrors.length <= 1) {
    return (
      <span className="font-semibold text-foreground">{active.IndexerId}</span>
    );
  }

  return (
    <div className="space-y-1">
      <Select
        size="sm"
        aria-label={`Select mirror for ${itemTitle}`}
        value={String(selectedIndex)}
        onChange={(e) => onSelect(Number(e.target.value))}
        className="h-7 text-xs font-semibold max-w-[200px]"
      >
        {mirrors.map((mirror, idx) => (
          <option key={`${mirror.IndexerId}-${idx}`} value={String(idx)}>
            {mirror.IndexerId} ({mirror.Seeders}s
            {mirror.DownloadVolumeFactor === 0 ? " · FL" : ""})
          </option>
        ))}
      </Select>
      <p className="text-[10px] text-muted-foreground">
        {mirrors.length} tracker mirrors
      </p>
    </div>
  );
}
