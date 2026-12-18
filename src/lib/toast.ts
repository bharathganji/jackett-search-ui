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

interface ToastTimerState {
  timer: ReturnType<typeof setTimeout> | null;
  remainingMs: number;
  startedAt: number | null;
  paused: boolean;
}

export const TOAST_AUTO_DISMISS_DISABLED_STORAGE_KEY =
  "jackett-toast-auto-dismiss-disabled";

const DEFAULT_DURATION_MS = 3500;
const MAX_TOASTS = 4;

let nextToastId = 1;
let toasts: ToastItem[] = [];
const listeners = new Set<() => void>();
const createdListeners = new Set<(item: ToastItem) => void>();
const prefListeners = new Set<() => void>();
const timerStates = new Map<number, ToastTimerState>();

function readAutoDismissDisabledFromStorage(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(
      TOAST_AUTO_DISMISS_DISABLED_STORAGE_KEY
    );
    if (raw === null) return false;
    if (raw === "true") return true;
    if (raw === "false") return false;
    return JSON.parse(raw) === true;
  } catch {
    return false;
  }
}

let autoDismissDisabled = readAutoDismissDisabledFromStorage();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function emitPref() {
  for (const listener of prefListeners) {
    listener();
  }
}

function clearTimerState(id: number): void {
  const state = timerStates.get(id);
  if (state?.timer) {
    clearTimeout(state.timer);
  }
  timerStates.delete(id);
}

function cancelAllActiveTimers(): void {
  for (const state of timerStates.values()) {
    if (state.timer) {
      clearTimeout(state.timer);
    }
  }
  timerStates.clear();
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e: StorageEvent) => {
    if (e.key === TOAST_AUTO_DISMISS_DISABLED_STORAGE_KEY) {
      const next = readAutoDismissDisabledFromStorage();
      if (next !== autoDismissDisabled) {
        autoDismissDisabled = next;
        if (autoDismissDisabled) {
          cancelAllActiveTimers();
        }
        emitPref();
      }
    }
  });
}

export function getToastAutoDismissDisabled(): boolean {
  return autoDismissDisabled;
}

export function setToastAutoDismissDisabled(disabled: boolean): void {
  autoDismissDisabled = disabled;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        TOAST_AUTO_DISMISS_DISABLED_STORAGE_KEY,
        JSON.stringify(disabled)
      );
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }
  if (disabled) {
    cancelAllActiveTimers();
  }
  emitPref();
}

export function subscribeToastAutoDismissDisabled(
  listener: () => void
): () => void {
  prefListeners.add(listener);
  return () => {
    prefListeners.delete(listener);
  };
}

export function dismissToast(id: number): void {
  clearTimerState(id);
  const next = toasts.filter((item) => item.id !== id);
  if (next.length !== toasts.length) {
    toasts = next;
    emit();
  }
}

export function pauseToast(id: number): void {
  const state = timerStates.get(id);
  if (!state || state.paused) return;
  if (state.timer) {
    clearTimeout(state.timer);
    state.timer = null;
  }
  if (state.startedAt !== null) {
    const elapsed = Math.max(0, Date.now() - state.startedAt);
    state.remainingMs = Math.max(0, state.remainingMs - elapsed);
    state.startedAt = null;
  }
  state.paused = true;
}

export function resumeToast(id: number): void {
  if (autoDismissDisabled) return;
  const state = timerStates.get(id);
  if (!state || !state.paused) return;
  state.paused = false;
  if (state.remainingMs <= 0) {
    dismissToast(id);
    return;
  }
  state.startedAt = Date.now();
  state.timer = setTimeout(() => {
    dismissToast(id);
  }, state.remainingMs);
}

export function clearToasts(): void {
  cancelAllActiveTimers();
  if (toasts.length > 0) {
    toasts = [];
    emit();
  }
}

function selectEvictionIndex(list: ToastItem[]): number {
  const timedNonErrorIdx = list.findIndex(
    (item) => item.type !== "error" && item.durationMs > 0
  );
  if (timedNonErrorIdx !== -1) return timedNonErrorIdx;

  const nonErrorIdx = list.findIndex((item) => item.type !== "error");
  if (nonErrorIdx !== -1) return nonErrorIdx;

  return 0;
}

function addToast(
  type: ToastType,
  message: string,
  durationMs?: number,
  action?: ToastAction
): number {
  const defaultDuration = type === "error" ? 0 : DEFAULT_DURATION_MS;
  const requestedDuration =
    durationMs === undefined ? defaultDuration : durationMs;
  const effectiveDuration = autoDismissDisabled ? 0 : requestedDuration;

  const id = nextToastId++;
  const createdItem: ToastItem = {
    id,
    type,
    message,
    durationMs: effectiveDuration,
    ...(action ? { action } : {}),
  };

  const next = [...toasts, createdItem];
  while (next.length > MAX_TOASTS) {
    const evictIdx = selectEvictionIndex(next.slice(0, -1));
    const [evicted] = next.splice(evictIdx, 1);
    if (evicted) {
      clearTimerState(evicted.id);
    }
  }
  toasts = next;
  emit();
  for (const listener of createdListeners) {
    listener(createdItem);
  }

  if (effectiveDuration > 0) {
    const timer = setTimeout(() => {
      dismissToast(id);
    }, effectiveDuration);
    timerStates.set(id, {
      timer,
      remainingMs: effectiveDuration,
      startedAt: Date.now(),
      paused: false,
    });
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
  success: (message: string, durationMs?: number, action?: ToastAction) =>
    addToast("success", message, durationMs, action),
  error: (message: string, durationMs: number = 0, action?: ToastAction) =>
    addToast("error", message, durationMs, action),
  info: (message: string, durationMs?: number, action?: ToastAction) =>
    addToast("info", message, durationMs, action),
  dismiss: dismissToast,
  pause: pauseToast,
  resume: resumeToast,
};
