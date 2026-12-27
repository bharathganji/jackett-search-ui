/**
 * Lightweight modal stack coordinator that manages background `inert` and
 * `aria-hidden="true"` isolation across single and nested modals.
 */

interface ModalEntry {
  id: symbol;
  element: HTMLElement;
}

interface SavedAttributes {
  inert: boolean;
  ariaHidden: string | null;
}

const modalStack: ModalEntry[] = [];
const backgroundSavedAttrs = new Map<HTMLElement, SavedAttributes>();

function setInertState(element: HTMLElement, inert: boolean): void {
  if (inert) {
    element.setAttribute("inert", "");
    element.setAttribute("aria-hidden", "true");
    (element as HTMLElement & { inert?: boolean }).inert = true;
  } else {
    element.removeAttribute("inert");
    (element as HTMLElement & { inert?: boolean }).inert = false;
  }
}

function getBackgroundTargets(): HTMLElement[] {
  if (typeof document === "undefined") return [];
  const appRoots = Array.from(
    document.querySelectorAll<HTMLElement>("[data-modal-app-root]")
  );
  if (appRoots.length > 0) {
    return appRoots;
  }
  const modalElements = new Set(modalStack.map((entry) => entry.element));
  return Array.from(document.body.children).filter(
    (child): child is HTMLElement =>
      child instanceof HTMLElement &&
      !modalElements.has(child) &&
      !child.hasAttribute("data-modal-portal") &&
      !child.hasAttribute("data-live-announcer")
  );
}

function syncModalInertStates(): void {
  if (modalStack.length === 0) {
    for (const [el, saved] of backgroundSavedAttrs.entries()) {
      if (!saved.inert) {
        el.removeAttribute("inert");
        (el as HTMLElement & { inert?: boolean }).inert = false;
      }
      if (saved.ariaHidden === null) {
        el.removeAttribute("aria-hidden");
      } else {
        el.setAttribute("aria-hidden", saved.ariaHidden);
      }
    }
    backgroundSavedAttrs.clear();
    return;
  }

  const targets = getBackgroundTargets();
  for (const target of targets) {
    if (!backgroundSavedAttrs.has(target)) {
      backgroundSavedAttrs.set(target, {
        inert: target.hasAttribute("inert"),
        ariaHidden: target.getAttribute("aria-hidden"),
      });
    }
    setInertState(target, true);
  }

  // Mark all lower modals inert and keep only the topmost modal interactive
  const topIndex = modalStack.length - 1;
  modalStack.forEach((entry, index) => {
    const isTop = index === topIndex;
    if (isTop) {
      entry.element.removeAttribute("inert");
      entry.element.removeAttribute("aria-hidden");
      (entry.element as HTMLElement & { inert?: boolean }).inert = false;
    } else {
      setInertState(entry.element, true);
    }
  });
}

export function registerModal(element: HTMLElement): symbol {
  const id = Symbol("modal");
  modalStack.push({ id, element });
  syncModalInertStates();
  return id;
}

export function unregisterModal(id: symbol): void {
  const idx = modalStack.findIndex((entry) => entry.id === id);
  if (idx !== -1) {
    modalStack.splice(idx, 1);
  }
  syncModalInertStates();
}

export function isTopmostModal(id: symbol): boolean {
  if (modalStack.length === 0) return false;
  return modalStack[modalStack.length - 1]?.id === id;
}

export function getModalCount(): number {
  return modalStack.length;
}
