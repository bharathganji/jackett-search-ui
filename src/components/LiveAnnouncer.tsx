import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { LiveAnnouncerContext } from "@/lib/liveAnnouncerContext";

interface LiveAnnouncerProviderProps {
  children: ReactNode;
}

export function LiveAnnouncerProvider({
  children,
}: LiveAnnouncerProviderProps) {
  const [politeMessage, setPoliteMessage] = useState("");
  const [assertiveMessage, setAssertiveMessage] = useState("");

  const politeRafRef = useRef<number | null>(null);
  const assertiveRafRef = useRef<number | null>(null);

  const announcePolite = useCallback((message: string) => {
    const trimmed = message.trim();
    if (!trimmed) return;

    if (politeRafRef.current !== null) {
      cancelAnimationFrame(politeRafRef.current);
      politeRafRef.current = null;
    }

    setPoliteMessage("");
    politeRafRef.current = requestAnimationFrame(() => {
      setPoliteMessage(trimmed);
      politeRafRef.current = null;
    });
  }, []);

  const announceAssertive = useCallback((message: string) => {
    const trimmed = message.trim();
    if (!trimmed) return;

    if (assertiveRafRef.current !== null) {
      cancelAnimationFrame(assertiveRafRef.current);
      assertiveRafRef.current = null;
    }

    setAssertiveMessage("");
    assertiveRafRef.current = requestAnimationFrame(() => {
      setAssertiveMessage(trimmed);
      assertiveRafRef.current = null;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (politeRafRef.current !== null) {
        cancelAnimationFrame(politeRafRef.current);
      }
      if (assertiveRafRef.current !== null) {
        cancelAnimationFrame(assertiveRafRef.current);
      }
    };
  }, []);

  const value = useMemo(
    () => ({ announcePolite, announceAssertive }),
    [announcePolite, announceAssertive]
  );

  return (
    <LiveAnnouncerContext.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {politeMessage}
      </div>
      <div
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        className="sr-only"
      >
        {assertiveMessage}
      </div>
    </LiveAnnouncerContext.Provider>
  );
}
