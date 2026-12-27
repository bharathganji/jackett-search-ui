import { useEffect } from "react";

import { Loader2 } from "lucide-react";

import { useAnnouncer } from "@/hooks/useAnnouncer";

export function LoadingState({
  message = "Loading...",
  announce = true,
}: {
  message?: string;
  announce?: boolean;
}) {
  const { announcePolite, clearPolite } = useAnnouncer();

  useEffect(() => {
    if (!announce || !message.trim()) return;
    announcePolite(message);
    return () => {
      clearPolite(message);
    };
  }, [announce, announcePolite, clearPolite, message]);

  return (
    <div
      aria-busy="true"
      aria-label={message}
      className="flex flex-col items-center justify-center p-8 space-y-4 animate-fadeIn"
    >
      <div className="relative" aria-hidden="true">
        <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full animate-pulse" />
        <Loader2 className="w-8 h-8 text-primary animate-spin relative z-10" />
      </div>
      <span className="text-muted-foreground font-medium animate-pulse">
        {message}
      </span>
    </div>
  );
}
