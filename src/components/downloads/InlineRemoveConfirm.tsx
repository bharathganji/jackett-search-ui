import { Button } from "@/components/ui/button";

export interface InlineRemoveConfirmProps {
  id: string;
  prompt: string;
  removeOnlyLabel: string;
  deleteFilesLabel: string;
  disabled?: boolean | undefined;
  onRemoveOnly: () => void;
  onDeleteFiles: () => void;
  onCancel: () => void;
}

export function InlineRemoveConfirm({
  id,
  prompt,
  removeOnlyLabel,
  deleteFilesLabel,
  disabled = false,
  onRemoveOnly,
  onDeleteFiles,
  onCancel,
}: InlineRemoveConfirmProps) {
  return (
    <div
      id={id}
      className="rounded-lg border border-destructive/30 bg-destructive/5 p-2.5 space-y-2"
    >
      <p className="text-[11px] font-medium text-foreground">{prompt}</p>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={onRemoveOnly}
          className="h-7 text-[11px] px-2.5"
        >
          {removeOnlyLabel}
        </Button>
        <Button
          type="button"
          variant="destructive"
          size="sm"
          disabled={disabled}
          onClick={onDeleteFiles}
          className="h-7 text-[11px] px-2.5"
        >
          {deleteFilesLabel}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCancel}
          className="h-7 text-[11px] px-2"
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
