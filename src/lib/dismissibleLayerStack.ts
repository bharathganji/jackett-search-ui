/**
 * Lightweight LIFO dismissible-layer stack coordinating Escape dismissal across
 * modals, popovers, and inline panels without coupling to modal `inert` state.
 */

interface DismissibleLayerEntry {
  id: symbol;
  onDismiss: () => void;
}

const layerStack: DismissibleLayerEntry[] = [];
let listenerAttached = false;

function handleDocumentKeyDown(event: KeyboardEvent): void {
  if (event.key !== "Escape" || event.defaultPrevented) return;
  const top = layerStack[layerStack.length - 1];
  if (!top) return;
  event.preventDefault();
  event.stopPropagation();
  top.onDismiss();
}

function attachListenerIfNeeded(): void {
  if (listenerAttached || typeof document === "undefined") return;
  document.addEventListener("keydown", handleDocumentKeyDown);
  listenerAttached = true;
}

function detachListenerIfIdle(): void {
  if (
    !listenerAttached ||
    layerStack.length > 0 ||
    typeof document === "undefined"
  ) {
    return;
  }
  document.removeEventListener("keydown", handleDocumentKeyDown);
  listenerAttached = false;
}

export function registerDismissibleLayer(onDismiss: () => void): symbol {
  const id = Symbol("dismissible-layer");
  layerStack.push({ id, onDismiss });
  attachListenerIfNeeded();
  return id;
}

export function unregisterDismissibleLayer(id: symbol): void {
  const idx = layerStack.findIndex((entry) => entry.id === id);
  if (idx !== -1) {
    layerStack.splice(idx, 1);
  }
  detachListenerIfIdle();
}

export function isTopmostDismissibleLayer(id: symbol): boolean {
  if (layerStack.length === 0) return false;
  return layerStack[layerStack.length - 1]?.id === id;
}

export function getDismissibleLayerCount(): number {
  return layerStack.length;
}
