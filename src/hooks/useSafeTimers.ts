import { useCallback, useEffect, useRef } from "react";

export interface SafeTimers {
  /**
   * Schedules a keyed timeout, automatically replacing any existing timer with the
   * same key and guaranteeing cancellation when the owning component unmounts.
   */
  schedule: (key: string, callback: () => void, delayMs: number) => void;
  /** Clears a single scheduled timer by key, if active. */
  clear: (key: string) => void;
  /** Clears all currently scheduled timers. */
  clearAll: () => void;
}

/**
 * Unmount-safe keyed timer manager to prevent leaked `setTimeout` callbacks
 * from firing stale state updates after component teardown.
 */
export function useSafeTimers(): SafeTimers {
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  const clear = useCallback((key: string) => {
    const existing = timersRef.current.get(key);
    if (existing !== undefined) {
      clearTimeout(existing);
      timersRef.current.delete(key);
    }
  }, []);

  const clearAll = useCallback(() => {
    for (const timerId of timersRef.current.values()) {
      clearTimeout(timerId);
    }
    timersRef.current.clear();
  }, []);

  const schedule = useCallback(
    (key: string, callback: () => void, delayMs: number) => {
      clear(key);
      const timerId = setTimeout(() => {
        timersRef.current.delete(key);
        callback();
      }, delayMs);
      timersRef.current.set(key, timerId);
    },
    [clear]
  );

  useEffect(() => {
    return () => {
      clearAll();
    };
  }, [clearAll]);

  return { schedule, clear, clearAll };
}
