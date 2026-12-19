import { Check, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";

export interface InfoHashCardProps {
  infoHash: string;
  copied: boolean;
  onCopyHash: () => void;
}

export function InfoHashCard({
  infoHash,
  copied,
  onCopyHash,
}: InfoHashCardProps) {
  return (
    <div className="rounded-xl border border-border/60 bg-secondary/20 p-3 space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground">
          InfoHash
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2.5 text-xs rounded-full"
          onClick={onCopyHash}
        >
          {copied ? (
            <>
              <Check
                className="h-3.5 w-3.5 mr-1 text-badge-success"
                aria-hidden="true"
              />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
              Copy Hash
            </>
          )}
        </Button>
      </div>
      <code className="block text-[11px] font-mono break-all text-foreground/90 bg-background/80 rounded-lg px-2.5 py-2 border border-border/40">
        {infoHash}
      </code>
    </div>
  );
}
