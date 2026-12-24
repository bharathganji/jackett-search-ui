export type ToastType = "success" | "error" | "info";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
  durationMs: number;
  action?: ToastAction | undefined;
}

let toastsSnapshot: ToastItem[] = [];
const toastListeners = new Set<() => void>();
const toastCreatedListeners = new Set<(item: ToastItem) => void>();

export function getToastsSnapshot(): ToastItem[] {
  return toastsSnapshot;
}

export function setToastsSnapshot(next: ToastItem[]): void {
  toastsSnapshot = next;
  for (const listener of toastListeners) {
    listener();
  }
}

export function notifyToastCreated(item: ToastItem): void {
  for (const listener of toastCreatedListeners) {
    listener(item);
  }
}

export function subscribeToasts(listener: () => void): () => void {
  toastListeners.add(listener);
  return () => {
    toastListeners.delete(listener);
  };
}

export function subscribeToastCreated(
  listener: (item: ToastItem) => void
): () => void {
  toastCreatedListeners.add(listener);
  return () => {
    toastCreatedListeners.delete(listener);
  };
}
