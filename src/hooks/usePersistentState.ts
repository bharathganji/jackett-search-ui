import { useCallback, useEffect, useRef, useState } from "react";

const PERSISTENT_STATE_SYNC_EVENT = "jackett-persistent-state-sync";

interface PersistentStateSyncDetail<T> {
  key: string;
  storage: Storage;
  value: T;
  sourceId: string;
}

let instanceCounter = 0;

export function usePersistentState<T>(
  key: string,
  defaultValue: T,
  storage: Storage = localStorage
): [T, (value: T | ((prev: T) => T)) => void] {
  const instanceIdRef = useRef<string>(`ps-${++instanceCounter}`);
  const defaultValueRef = useRef<T>(defaultValue);
  defaultValueRef.current = defaultValue;

  const [state, setState] = useState<T>(() => {
    try {
      const item = storage.getItem(key);
      return item ? (JSON.parse(item) as T) : defaultValue;
    } catch (error) {
      console.warn(`Error reading ${key} from storage:`, error);
      return defaultValue;
    }
  });

  const setPersistentState = useCallback(
    (value: T | ((prev: T) => T)) => {
      setState((prev) => {
        const valueToStore =
          typeof value === "function"
            ? (value as (prevState: T) => T)(prev)
            : value;

        try {
          storage.setItem(key, JSON.stringify(valueToStore));
        } catch (error) {
          console.warn(`Error setting ${key} in storage:`, error);
        }

        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent<PersistentStateSyncDetail<T>>(
              PERSISTENT_STATE_SYNC_EVENT,
              {
                detail: {
                  key,
                  storage,
                  value: valueToStore,
                  sourceId: instanceIdRef.current,
                },
              }
            )
          );
        }

        return valueToStore;
      });
    },
    [key, storage]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleSameTabSync = (event: Event) => {
      const customEvent = event as CustomEvent<PersistentStateSyncDetail<T>>;
      const detail = customEvent.detail;
      if (
        !detail ||
        detail.key !== key ||
        detail.storage !== storage ||
        detail.sourceId === instanceIdRef.current
      ) {
        return;
      }
      setState(detail.value);
    };

    const handleStorageEvent = (event: StorageEvent) => {
      if (event.key !== key) return;
      if (event.storageArea && event.storageArea !== storage) return;

      if (event.newValue === null) {
        setState(defaultValueRef.current);
        return;
      }

      try {
        setState(JSON.parse(event.newValue) as T);
      } catch (error) {
        console.warn(`Error parsing storage sync for ${key}:`, error);
      }
    };

    window.addEventListener(PERSISTENT_STATE_SYNC_EVENT, handleSameTabSync);
    window.addEventListener("storage", handleStorageEvent);

    return () => {
      window.removeEventListener(
        PERSISTENT_STATE_SYNC_EVENT,
        handleSameTabSync
      );
      window.removeEventListener("storage", handleStorageEvent);
    };
  }, [key, storage]);

  return [state, setPersistentState];
}

export function useLocalStorage<T>(key: string, defaultValue: T) {
  return usePersistentState(key, defaultValue, localStorage);
}
