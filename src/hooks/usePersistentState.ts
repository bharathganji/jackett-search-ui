import { useCallback, useRef, useSyncExternalStore } from "react";

export interface UsePersistentStateOptions<T> {
  sanitize?: ((raw: unknown) => T) | undefined;
}

interface StorageStore<T> {
  key: string;
  storage: Storage;
  initialized: boolean;
  raw: string | null;
  value: T;
  hasInMemoryFallback: boolean;
  listeners: Set<() => void>;
  storageListenerAttached: boolean;
  defaultValue: T;
  sanitize?: ((raw: unknown) => T) | undefined;
}

const storesByStorage = new WeakMap<
  Storage,
  Map<string, StorageStore<unknown>>
>();

function readRawFromStorage(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch (error) {
    console.warn(`Error reading ${key} from storage:`, error);
    return null;
  }
}

function getOrCreateStore<T>(
  storage: Storage,
  key: string,
  defaultValue: T
): StorageStore<T> {
  let keyMap = storesByStorage.get(storage);
  if (!keyMap) {
    keyMap = new Map<string, StorageStore<unknown>>();
    storesByStorage.set(storage, keyMap);
  }

  let store = keyMap.get(key) as StorageStore<T> | undefined;
  if (!store) {
    store = {
      key,
      storage,
      initialized: false,
      raw: null,
      value: defaultValue,
      hasInMemoryFallback: false,
      listeners: new Set(),
      storageListenerAttached: false,
      defaultValue,
    };
    keyMap.set(key, store as StorageStore<unknown>);
  }
  return store;
}

function notifyStoreListeners<T>(store: StorageStore<T>): void {
  for (const listener of store.listeners) {
    listener();
  }
}

function getStoreSnapshot<T>(store: StorageStore<T>, defaultValue: T): T {
  if (store.initialized) {
    return store.value;
  }

  const currentRaw = readRawFromStorage(store.storage, store.key);

  if (currentRaw !== null && currentRaw === store.raw) {
    store.initialized = true;
    store.hasInMemoryFallback = false;
    return store.value;
  }

  store.initialized = true;
  store.raw = currentRaw;
  store.hasInMemoryFallback = false;

  if (currentRaw === null) {
    store.value = defaultValue;
    return store.value;
  }

  try {
    const parsed: unknown = JSON.parse(currentRaw);
    store.value = store.sanitize ? store.sanitize(parsed) : (parsed as T);
  } catch (error) {
    console.warn(`Error reading ${store.key} from storage:`, error);
    store.value = defaultValue;
  }

  return store.value;
}

function setStoreValue<T>(
  store: StorageStore<T>,
  defaultValue: T,
  updater: T | ((prev: T) => T)
): void {
  const prev = getStoreSnapshot(store, defaultValue);
  const nextValue =
    typeof updater === "function"
      ? (updater as (prevState: T) => T)(prev)
      : updater;

  try {
    const serialized = JSON.stringify(nextValue);
    store.storage.setItem(store.key, serialized);
    store.raw = serialized;
    store.value = nextValue;
    store.hasInMemoryFallback = false;
    store.initialized = true;
  } catch (error) {
    console.warn(`Error setting ${store.key} in storage:`, error);
    store.value = nextValue;
    store.hasInMemoryFallback = true;
    store.initialized = true;
  }

  notifyStoreListeners(store);
}

function subscribeToStore<T>(
  store: StorageStore<T>,
  listener: () => void
): () => void {
  store.listeners.add(listener);

  let handleStorageEvent: ((event: StorageEvent) => void) | null = null;
  if (typeof window !== "undefined" && !store.storageListenerAttached) {
    store.storageListenerAttached = true;
    handleStorageEvent = (event: StorageEvent) => {
      if (event.key !== store.key) return;
      if (event.storageArea && event.storageArea !== store.storage) return;

      if (event.newValue === null) {
        const currentRaw = readRawFromStorage(store.storage, store.key);
        store.raw = currentRaw;
        store.value = store.defaultValue;
        store.hasInMemoryFallback = currentRaw !== null;
        store.initialized = true;
        notifyStoreListeners(store);
        return;
      }

      try {
        const parsed: unknown = JSON.parse(event.newValue);
        const sanitized = store.sanitize
          ? store.sanitize(parsed)
          : (parsed as T);
        const currentRaw = readRawFromStorage(store.storage, store.key);
        store.raw = currentRaw;
        store.value = sanitized;
        store.hasInMemoryFallback = currentRaw !== event.newValue;
        store.initialized = true;
        notifyStoreListeners(store);
      } catch (error) {
        console.warn(`Error parsing storage sync for ${store.key}:`, error);
        if (store.sanitize) {
          const currentRaw = readRawFromStorage(store.storage, store.key);
          store.raw = currentRaw;
          store.value = store.defaultValue;
          store.hasInMemoryFallback = currentRaw !== null;
          store.initialized = true;
          notifyStoreListeners(store);
        }
      }
    };
    window.addEventListener("storage", handleStorageEvent);
    // Attach cleanup reference on store via closure
    (
      store as StorageStore<T> & {
        _storageHandler?: (event: StorageEvent) => void;
      }
    )._storageHandler = handleStorageEvent;
  }

  return () => {
    store.listeners.delete(listener);
    if (store.listeners.size === 0) {
      store.initialized = false;
      store.hasInMemoryFallback = false;
      if (store.storageListenerAttached) {
        const handler = (
          store as StorageStore<T> & {
            _storageHandler?: (event: StorageEvent) => void;
          }
        )._storageHandler;
        if (typeof window !== "undefined" && handler) {
          window.removeEventListener("storage", handler);
        }
        store.storageListenerAttached = false;
        delete (
          store as StorageStore<T> & {
            _storageHandler?: (event: StorageEvent) => void;
          }
        )._storageHandler;
      }
    }
  };
}

export function usePersistentState<T>(
  key: string,
  defaultValue: T,
  storage: Storage = localStorage,
  options?: UsePersistentStateOptions<T>
): [T, (value: T | ((prev: T) => T)) => void] {
  const defaultValueRef = useRef<T>(defaultValue);
  defaultValueRef.current = defaultValue;

  const store = getOrCreateStore(storage, key, defaultValue);
  store.defaultValue = defaultValue;
  store.sanitize = options?.sanitize;

  const subscribe = useCallback(
    (onStoreChange: () => void) => subscribeToStore(store, onStoreChange),
    [store]
  );

  const getSnapshot = useCallback(
    () => getStoreSnapshot(store, defaultValueRef.current),
    [store]
  );

  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const setPersistentState = useCallback(
    (value: T | ((prev: T) => T)) => {
      setStoreValue(store, defaultValueRef.current, value);
    },
    [store]
  );

  return [state, setPersistentState];
}

export function useLocalStorage<T>(
  key: string,
  defaultValue: T,
  options?: UsePersistentStateOptions<T>
) {
  return usePersistentState(key, defaultValue, localStorage, options);
}
