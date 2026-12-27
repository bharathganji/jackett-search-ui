import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { LiveAnnouncerContext } from "@/lib/liveAnnouncerContext";
import { subscribeToastCreated } from "@/lib/toastBridge";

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
  const pendingPoliteMessageRef = useRef<string | null>(null);
  const currentPoliteMessageRef = useRef<string>("");

  const clearPolite = useCallback((expectedMessage?: string) => {
    if (expectedMessage !== undefined) {
      const target = expectedMessage.trim();
      if (
        politeRafRef.current !== null &&
        pendingPoliteMessageRef.current === target
      ) {
        cancelAnimationFrame(politeRafRef.current);
        politeRafRef.current = null;
        pendingPoliteMessageRef.current = null;
      }
      if (currentPoliteMessageRef.current === target) {
        currentPoliteMessageRef.current = "";
        setPoliteMessage("");
      }
      return;
    }

    if (politeRafRef.current !== null) {
      cancelAnimationFrame(politeRafRef.current);
      politeRafRef.current = null;
    }
    pendingPoliteMessageRef.current = null;
    currentPoliteMessageRef.current = "";
    setPoliteMessage("");
  }, []);

  const announcePolite = useCallback((message: string) => {
    const trimmed = message.trim();
    if (!trimmed) return;

    if (politeRafRef.current !== null) {
      cancelAnimationFrame(politeRafRef.current);
      politeRafRef.current = null;
    }

    pendingPoliteMessageRef.current = trimmed;
    currentPoliteMessageRef.current = "";
    setPoliteMessage("");
    politeRafRef.current = requestAnimationFrame(() => {
      pendingPoliteMessageRef.current = null;
      currentPoliteMessageRef.current = trimmed;
      setPoliteMessage(trimmed);
      politeRafRef.current = null;
    });
  }, []);

  const announceAssertive = useCallback(
    (message: string) => {
      const trimmed = message.trim();
      if (!trimmed) return;

      // Clear any stale in-progress polite announcement when an urgent error occurs
      clearPolite();

      if (assertiveRafRef.current !== null) {
        cancelAnimationFrame(assertiveRafRef.current);
        assertiveRafRef.current = null;
      }

      setAssertiveMessage("");
      assertiveRafRef.current = requestAnimationFrame(() => {
        setAssertiveMessage(trimmed);
        assertiveRafRef.current = null;
      });
    },
    [clearPolite]
  );

  useEffect(() => {
    const unsubscribe = subscribeToastCreated((item) => {
      if (item.type === "error") {
        announceAssertive(item.message);
      } else {
        announcePolite(item.message);
      }
    });
    return () => {
      unsubscribe();
      if (politeRafRef.current !== null) {
        cancelAnimationFrame(politeRafRef.current);
      }
      if (assertiveRafRef.current !== null) {
        cancelAnimationFrame(assertiveRafRef.current);
      }
    };
  }, [announceAssertive, announcePolite]);

  const value = useMemo(
    () => ({ announcePolite, announceAssertive, clearPolite }),
    [announcePolite, announceAssertive, clearPolite]
  );

  return (
    <LiveAnnouncerContext.Provider value={value}>
      {children}
      <div
        data-live-announcer
        className="fixed top-0 left-0 w-px h-px overflow-hidden pointer-events-none"
      >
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
      </div>
    </LiveAnnouncerContext.Provider>
  );
}
