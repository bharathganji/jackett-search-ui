import { useState } from "react";

import { ShieldAlert, ShieldOff, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_RELEASE_RULE_ENTRIES } from "@/hooks/useReleaseRules";

interface ReleaseRulesTabProps {
  blockedGroups: string[];
  blockedKeywords: string[];
  bypassRules: boolean;
  onToggleBypassRules: () => void;
  onAddBlockedGroup: (group: string) => boolean;
  onRemoveBlockedGroup: (group: string) => void;
  onAddBlockedKeyword: (keyword: string) => boolean;
  onRemoveBlockedKeyword: (keyword: string) => void;
}

export function ReleaseRulesTab({
  blockedGroups,
  blockedKeywords,
  bypassRules,
  onToggleBypassRules,
  onAddBlockedGroup,
  onRemoveBlockedGroup,
  onAddBlockedKeyword,
  onRemoveBlockedKeyword,
}: ReleaseRulesTabProps) {
  const [groupInput, setGroupInput] = useState("");
  const [keywordInput, setKeywordInput] = useState("");

  const handleAddGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupInput.trim()) return;
    if (onAddBlockedGroup(groupInput)) {
      setGroupInput("");
    }
  };

  const handleAddKeyword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keywordInput.trim()) return;
    if (onAddBlockedKeyword(keywordInput)) {
      setKeywordInput("");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-secondary/20 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs text-foreground/90">
          {bypassRules ? (
            <ShieldOff className="h-4 w-4 text-amber-500" aria-hidden="true" />
          ) : (
            <ShieldAlert className="h-4 w-4 text-primary" aria-hidden="true" />
          )}
          <span>
            {bypassRules
              ? "Global release rules are temporarily bypassed for this session."
              : "Global rules automatically hide matching groups and keywords across all searches."}
          </span>
        </div>
        <Button
          type="button"
          variant={bypassRules ? "default" : "outline"}
          size="sm"
          aria-pressed={bypassRules}
          onClick={onToggleBypassRules}
          className="h-7 px-3 text-xs rounded-full shrink-0"
        >
          {bypassRules ? "Resume rules" : "Bypass temporarily"}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Blocked Groups */}
        <div className="rounded-xl border border-border/70 bg-secondary/15 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Blocked Release Groups
            </h3>
            <span className="text-[11px] font-mono tabular-nums text-muted-foreground">
              {blockedGroups.length}/{MAX_RELEASE_RULE_ENTRIES}
            </span>
          </div>
          <form onSubmit={handleAddGroup} className="flex gap-1.5">
            <Input
              size="sm"
              value={groupInput}
              onChange={(e) => setGroupInput(e.target.value)}
              placeholder="Add group (e.g. YIFY, RARBG)..."
              aria-label="Block release group"
              className="h-8 text-xs bg-background"
            />
            <Button
              type="submit"
              size="sm"
              disabled={
                !groupInput.trim() ||
                blockedGroups.length >= MAX_RELEASE_RULE_ENTRIES
              }
              className="h-8 px-3 text-xs shrink-0"
            >
              Block
            </Button>
          </form>
          {blockedGroups.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">
              No globally blocked release groups yet.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
              {blockedGroups.map((grp) => (
                <span
                  key={grp}
                  className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 text-destructive px-2.5 py-0.5 text-xs font-mono font-semibold"
                >
                  -{grp}
                  <button
                    type="button"
                    aria-label={`Unblock release group ${grp}`}
                    onClick={() => onRemoveBlockedGroup(grp)}
                    className="hover:text-foreground rounded-full"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Blocked Keywords */}
        <div className="rounded-xl border border-border/70 bg-secondary/15 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Blocked Keywords
            </h3>
            <span className="text-[11px] font-mono tabular-nums text-muted-foreground">
              {blockedKeywords.length}/{MAX_RELEASE_RULE_ENTRIES}
            </span>
          </div>
          <form onSubmit={handleAddKeyword} className="flex gap-1.5">
            <Input
              size="sm"
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              placeholder="Add keyword (e.g. HDCAM, TS, KORSUB)..."
              aria-label="Block keyword"
              className="h-8 text-xs bg-background"
            />
            <Button
              type="submit"
              size="sm"
              disabled={
                !keywordInput.trim() ||
                blockedKeywords.length >= MAX_RELEASE_RULE_ENTRIES
              }
              className="h-8 px-3 text-xs shrink-0"
            >
              Block
            </Button>
          </form>
          {blockedKeywords.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">
              No globally blocked keywords yet.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto">
              {blockedKeywords.map((kw) => (
                <span
                  key={kw}
                  className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 text-destructive px-2.5 py-0.5 text-xs font-semibold"
                >
                  {kw}
                  <button
                    type="button"
                    aria-label={`Unblock keyword ${kw}`}
                    onClick={() => onRemoveBlockedKeyword(kw)}
                    className="hover:text-foreground rounded-full"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
