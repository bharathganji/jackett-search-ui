import { useCallback, useRef } from "react";

export function useEventSource() {
  // Ref to store the EventSource instance
  const eventSourceRef = useRef<EventSource | null>(null);
  // Ref to store the timeout ID for cleanup
  const timeoutIdRef = useRef<ReturnType<typeof setTimeout> | number | null>(
    null
  );

  // Function to close the EventSource connection
  const closeEventSource = useCallback((): void => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
  }, []);

  // Function to set a timeout
  const setTimeoutId = useCallback(
    (timeoutId: ReturnType<typeof setTimeout> | number): void => {
      // Clear any existing timeout
      if (timeoutIdRef.current !== null) {
        clearTimeout(timeoutIdRef.current);
      }
      timeoutIdRef.current = timeoutId;
    },
    []
  );

  // Function to clear the timeout
  const clearTimeoutId = useCallback((): void => {
    if (timeoutIdRef.current !== null) {
      clearTimeout(timeoutIdRef.current);
      timeoutIdRef.current = null;
    }
  }, []);

  // Cleanup effect
  const cleanupEventSource = useCallback((): void => {
    closeEventSource();
    clearTimeoutId();
  }, [closeEventSource, clearTimeoutId]);

  return {
    eventSourceRef,
    timeoutIdRef,
    closeEventSource,
    setTimeoutId,
    clearTimeoutId,
    cleanupEventSource,
  };
}
