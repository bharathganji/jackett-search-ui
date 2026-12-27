import { type ReactNode, useEffect } from "react";

import { useAnnouncer } from "@/hooks/useAnnouncer";

export interface LoadingFallbackProps {
  message: string;
  announce?: boolean | undefined;
  className?: string | undefined;
  children?: ReactNode | undefined;
}

/**
 * Non-live `aria-busy="true"` loading container that routes status announcements
 * through the centralized LiveAnnouncer instead of placing `aria-busy` on a live region.
 */
export function LoadingFallback({
  message,
  announce = true,
  className,
  children,
}: LoadingFallbackProps) {
  const { announcePolite, clearPolite } = useAnnouncer();

  useEffect(() => {
    if (!announce || !message.trim()) return;
    announcePolite(message);
    return () => {
      clearPolite(message);
    };
  }, [announce, announcePolite, clearPolite, message]);

  return (
    <div aria-busy="true" className={className}>
      {children ?? message}
    </div>
  );
}
