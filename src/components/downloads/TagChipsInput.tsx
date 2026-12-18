import { useId, useMemo, useRef, useState } from "react";

import { Plus, X } from "lucide-react";

import { useFocusRestoration } from "@/hooks/useFocusRestoration";

interface TagChipsInputProps {
  label: string;
  tags: string[];
  availableTags: string[];
  onChange: (nextTags: string[]) => void;
  placeholder?: string;
}

export function TagChipsInput({
  label,
  tags,
  availableTags,
  onChange,
  placeholder = "Add tag...",
}: TagChipsInputProps) {
  const [draft, setDraft] = useState("");
  const inputId = useId();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const removeBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const { scheduleListFocus } = useFocusRestoration();

  removeBtnRefs.current.length = tags.length;

  const suggestions = useMemo(() => {
    const existing = new Set(tags.map((t) => t.toLowerCase()));
    const needle = draft.trim().toLowerCase();
    return availableTags.filter(
      (tag) =>
        !existing.has(tag.toLowerCase()) &&
        (!needle || tag.toLowerCase().includes(needle))
    );
  }, [availableTags, draft, tags]);

  const addTag = (raw: string) => {
    const cleaned = raw.trim().replace(/,+$/, "").trim();
    if (!cleaned) return;
    if (tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setDraft("");
      return;
    }
    onChange([...tags, cleaned]);
    setDraft("");
  };

  const removeTag = (target: string, index?: number) => {
    onChange(tags.filter((t) => t !== target));
    if (typeof index === "number") {
      scheduleListFocus(
        () => removeBtnRefs.current,
        index,
        () => inputRef.current
      );
    }
  };

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={inputId}
        className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
      >
        {label}
      </label>

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag, index) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary pl-2.5 pr-1 py-0.5 text-[11px] font-medium"
            >
              <span>{tag}</span>
              <button
                ref={(el) => {
                  removeBtnRefs.current[index] = el;
                }}
                type="button"
                onClick={() => removeTag(tag, index)}
                aria-label={`Remove ${label.toLowerCase()} ${tag}`}
                className="target-min-hit inline-flex items-center justify-center min-h-6 min-w-6 rounded-full hover:bg-primary/20"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center gap-1.5">
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          list={availableTags.length > 0 ? listId : undefined}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              addTag(draft);
            } else if (e.key === "Backspace" && !draft && tags.length > 0) {
              removeTag(tags[tags.length - 1]!);
            }
          }}
          placeholder={placeholder}
          className="flex-1 min-w-0 h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
        <button
          type="button"
          onClick={() => addTag(draft)}
          disabled={!draft.trim()}
          aria-label={`Add ${label.toLowerCase()}`}
          className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-input bg-background text-muted-foreground hover:text-foreground hover:bg-muted/60 disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {availableTags.length > 0 && (
        <datalist id={listId}>
          {suggestions.map((tag) => (
            <option key={tag} value={tag} />
          ))}
        </datalist>
      )}
    </div>
  );
}
