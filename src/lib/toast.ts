export type ToastType = "success" | "error" | "info";

export interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

const DEFAULT_DURATION_MS = 3500;
const MAX_TOASTS = 4;

let nextToastId = 1;
let toasts: ToastItem[] = [];
const listeners = new Set<() => void>();
const createdListeners = new Set<(item: ToastItem) => void>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

export function dismissToast(id: number): void {
  const timer = timers.get(id);
  if (timer) {
    clearTimeout(timer);
    timers.delete(id);
  }
  const next = toasts.filter((item) => item.id !== id);
  if (next.length !== toasts.length) {
    toasts = next;
    emit();
  }
}

export function clearToasts(): void {
  for (const timer of timers.values()) {
    clearTimeout(timer);
  }
  timers.clear();
  if (toasts.length > 0) {
    toasts = [];
    emit();
  }
}

function addToast(
  type: ToastType,
  message: string,
  durationMs: number = DEFAULT_DURATION_MS
): number {
  const id = nextToastId++;
  const createdItem: ToastItem = { id, type, message };
  const next = [...toasts, createdItem];
  if (next.length > MAX_TOASTS) {
    const evicted = next.splice(0, next.length - MAX_TOASTS);
    for (const item of evicted) {
      const timer = timers.get(item.id);
      if (timer) {
        clearTimeout(timer);
        timers.delete(item.id);
      }
    }
  }
  toasts = next;
  emit();
  for (const listener of createdListeners) {
    listener(createdItem);
  }

  if (durationMs > 0) {
    const timer = setTimeout(() => {
      dismissToast(id);
    }, durationMs);
    timers.set(id, timer);
  }

  return id;
}

export function subscribeToasts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function subscribeToastCreated(
  listener: (item: ToastItem) => void
): () => void {
  createdListeners.add(listener);
  return () => {
    createdListeners.delete(listener);
  };
}

export function getToastsSnapshot(): ToastItem[] {
  return toasts;
}

export const toast = {
  success: (message: string, durationMs?: number) =>
    addToast("success", message, durationMs),
  error: (message: string, durationMs?: number) =>
    addToast("error", message, durationMs),
  info: (message: string, durationMs?: number) =>
    addToast("info", message, durationMs),
  dismiss: dismissToast,
};
