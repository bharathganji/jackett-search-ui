import { RangeSlider } from "@/components/ui/range-slider";

interface QualityWeightSliderProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  disabled: boolean;
  onChange: (next: number) => void;
  onCommit?: (() => void) | undefined;
}

export function QualityWeightSlider({
  label,
  value,
  min = -60,
  max = 80,
  disabled,
  onChange,
  onCommit,
}: QualityWeightSliderProps) {
  return (
    <label className="flex items-center justify-between gap-2 min-h-6 text-xs">
      <span className="text-foreground/85 font-medium w-24 shrink-0 truncate">
        {label}
      </span>
      <RangeSlider
        min={min}
        max={max}
        step={2}
        value={value}
        disabled={disabled}
        aria-label={`${label} weight`}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={onCommit}
        onTouchEnd={onCommit}
        onKeyUp={onCommit}
        onBlur={onCommit}
        className="flex-1"
      />
      <span className="w-10 text-right font-mono tabular-nums text-[11px] font-semibold text-muted-foreground">
        {value > 0 ? `+${value}` : value}
      </span>
    </label>
  );
}
