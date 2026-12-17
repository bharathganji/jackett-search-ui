import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface SaveSearchFormProps {
  saveSearchName: string;
  onChangeName: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

export function SaveSearchForm({
  saveSearchName,
  onChangeName,
  onSubmit,
  onCancel,
}: SaveSearchFormProps) {
  return (
    <form
      className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!saveSearchName.trim()) return;
        onSubmit();
      }}
    >
      <Input
        type="text"
        value={saveSearchName}
        onChange={(e) => onChangeName(e.target.value)}
        placeholder="Name this search recipe..."
        aria-label="Saved search name"
        className="h-8 flex-1 min-w-[160px] text-xs bg-background"
        autoFocus
      />
      <Button
        type="submit"
        size="sm"
        disabled={!saveSearchName.trim()}
        className="h-8 px-3 text-xs font-semibold rounded-full"
      >
        Save recipe
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 px-2.5 text-xs rounded-full"
        onClick={onCancel}
      >
        Cancel
      </Button>
    </form>
  );
}
