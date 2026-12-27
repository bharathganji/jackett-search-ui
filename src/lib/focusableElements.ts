const FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "object",
  "embed",
  "[contenteditable]",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export function isElementHidden(element: HTMLElement): boolean {
  if (element.closest("[hidden], [aria-hidden='true'], [inert]")) {
    return true;
  }

  const checkVisibility = (
    element as HTMLElement & {
      checkVisibility?: (options?: {
        checkOpacity?: boolean;
        checkVisibilityCSS?: boolean;
      }) => boolean;
    }
  ).checkVisibility;

  if (typeof checkVisibility === "function") {
    if (
      !checkVisibility.call(element, {
        checkOpacity: false,
        checkVisibilityCSS: true,
      })
    ) {
      return true;
    }
  } else if (
    typeof window !== "undefined" &&
    typeof window.getComputedStyle === "function"
  ) {
    let current: HTMLElement | null = element;
    while (current) {
      const style = window.getComputedStyle(current);
      if (style.display === "none" || style.visibility === "hidden") {
        return true;
      }
      current = current.parentElement;
    }
  }

  return false;
}

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const candidates = Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
  );
  const visible = candidates.filter((el) => {
    if (el.tabIndex < 0) return false;
    return !isElementHidden(el);
  });

  // Collapse each named radio group (scoped by owning form) to a single tab stop:
  // the checked radio if present, otherwise the first visible enabled radio.
  const radioGroups = new Map<
    HTMLFormElement | null,
    Map<string, HTMLInputElement[]>
  >();

  for (const el of visible) {
    if (
      el instanceof HTMLInputElement &&
      el.type === "radio" &&
      el.name.length > 0
    ) {
      const formKey = el.form ?? null;
      let byName = radioGroups.get(formKey);
      if (!byName) {
        byName = new Map<string, HTMLInputElement[]>();
        radioGroups.set(formKey, byName);
      }
      const group = byName.get(el.name);
      if (group) {
        group.push(el);
      } else {
        byName.set(el.name, [el]);
      }
    }
  }

  if (radioGroups.size === 0) {
    return visible;
  }

  const allowedRadios = new Set<HTMLInputElement>();
  for (const byName of radioGroups.values()) {
    for (const group of byName.values()) {
      const checked = group.find((radio) => radio.checked);
      const chosen = checked ?? group[0];
      if (chosen) {
        allowedRadios.add(chosen);
      }
    }
  }

  return visible.filter((el) => {
    if (
      el instanceof HTMLInputElement &&
      el.type === "radio" &&
      el.name.length > 0
    ) {
      return allowedRadios.has(el);
    }
    return true;
  });
}
