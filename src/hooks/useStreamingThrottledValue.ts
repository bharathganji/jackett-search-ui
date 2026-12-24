import { useEffect, useRef, useState } from "react";

/**
 * Returns `value` immediately when `isStreaming` is false, and throttles
 * updates to at most once per `intervalMs` while `isStreaming` is true.
 */
export function useStreamingThrottledValue<T>(
  value: T,
  isStreaming: boolean,
  intervalMs: number
): T {
  const latestRef = useRef(value);
  latestRef.current = value;

  const [throttledValue, setThrottledValue] = useState<T>(value);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasStreamingRef = useRef(isStreaming);

  useEffect(() => {
    if (!isStreaming) {
      wasStreamingRef.current = false;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    if (!wasStreamingRef.current) {
      wasStreamingRef.current = true;
      setThrottledValue(latestRef.current);
      return;
    }

    if (timerRef.current === null) {
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setThrottledValue(latestRef.current);
      }, intervalMs);
    }
  }, [isStreaming, value, intervalMs]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  return isStreaming ? throttledValue : value;
}
