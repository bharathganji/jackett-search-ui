import { useRef, useState } from "react";

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CategoryFilterPopoverBody } from "./CategoryFilterPopoverBody";

interface MockMediaState {
  desktop: boolean;
  coarsePointer: boolean;
}

function createMatchMediaMock(initial: MockMediaState) {
  const state: MockMediaState = { ...initial };
  const listeners = new Map<string, Set<() => void>>();

  const getMatches = (query: string) => {
    if (query === "(min-width: 640px)") return state.desktop;
    if (query === "(pointer: coarse)") return state.coarsePointer;
    return false;
  };

  const matchMedia = vi.fn((query: string): MediaQueryList => {
    if (!listeners.has(query)) {
      listeners.set(query, new Set());
    }
    const queryListeners = listeners.get(query)!;
    return {
      get matches() {
        return getMatches(query);
      },
      media: query,
      onchange: null,
      addEventListener: (
        _type: string,
        cb: EventListenerOrEventListenerObject
      ) => {
        if (typeof cb === "function") {
          queryListeners.add(cb as () => void);
        }
      },
      removeEventListener: (
        _type: string,
        cb: EventListenerOrEventListenerObject
      ) => {
        if (typeof cb === "function") {
          queryListeners.delete(cb as () => void);
        }
      },
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(() => true),
    } as unknown as MediaQueryList;
  });

  const setState = (next: Partial<MockMediaState>) => {
    Object.assign(state, next);
    for (const set of listeners.values()) {
      for (const cb of set) {
        cb();
      }
    }
  };

  return { matchMedia, setState };
}

function makeRect(overrides: Partial<DOMRect>): DOMRect {
  return {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    width: 0,
    height: 0,
    x: 0,
    y: 0,
    toJSON: () => {},
    ...overrides,
  } as DOMRect;
}

function Harness({
  initialOpen = true,
  selectedCategories = [],
  onToggleCategory = vi.fn(),
  onClearFromPopover = vi.fn(),
}: {
  initialOpen?: boolean;
  selectedCategories?: number[];
  onToggleCategory?: (catId: number) => void;
  onClearFromPopover?: (ref: React.RefObject<HTMLInputElement | null>) => void;
}) {
  const [open, setOpen] = useState(initialOpen);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  return (
    <div>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
      >
        All Categories
      </button>
      {open && (
        <CategoryFilterPopoverBody
          open={open}
          onOpenChange={setOpen}
          popoverId="test-cat-popover"
          triggerRef={triggerRef}
          selectedCategories={selectedCategories}
          onToggleCategory={onToggleCategory}
          onClearFromPopover={onClearFromPopover}
        />
      )}
    </div>
  );
}

describe("CategoryFilterPopoverBody", () => {
  const originalInnerWidth = window.innerWidth;
  const originalInnerHeight = window.innerHeight;
  const originalMatchMedia = window.matchMedia;
  const originalMaxTouchPoints = navigator.maxTouchPoints;

  afterEach(() => {
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: originalInnerWidth,
    });
    Object.defineProperty(window, "innerHeight", {
      writable: true,
      configurable: true,
      value: originalInnerHeight,
    });
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    });
    Object.defineProperty(navigator, "maxTouchPoints", {
      writable: true,
      configurable: true,
      value: originalMaxTouchPoints,
    });
    vi.restoreAllMocks();
  });

  it("stretches to match the full-width trigger with no left gap on mobile viewports (<640px)", () => {
    const { matchMedia } = createMatchMediaMock({
      desktop: false,
      coarsePointer: true,
    });
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: matchMedia,
    });
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: 390,
    });
    Object.defineProperty(window, "innerHeight", {
      writable: true,
      configurable: true,
      value: 844,
    });

    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        if (
          this.tagName === "BUTTON" &&
          this.textContent === "All Categories"
        ) {
          return makeRect({
            top: 160,
            bottom: 216,
            left: 16,
            right: 374,
            width: 358,
            height: 56,
          });
        }
        return makeRect({
          top: 224,
          bottom: 580,
          left: 16,
          right: 374,
          width: 358,
          height: 356,
        });
      }
    );

    render(<Harness />);
    const dialog = screen.getByRole("dialog", {
      name: "Select Torznab categories",
    });

    expect(dialog).toHaveClass("w-full", "sm:w-80");
    expect(dialog.style.left).toBe("16px");
    expect(dialog.style.width).toBe("358px");
  });

  it("right-aligns with w-80 on desktop viewports (>=640px) and updates on breakpoint resize", () => {
    const { matchMedia, setState } = createMatchMediaMock({
      desktop: true,
      coarsePointer: false,
    });
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: matchMedia,
    });
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: 1024,
    });
    Object.defineProperty(window, "innerHeight", {
      writable: true,
      configurable: true,
      value: 768,
    });

    let triggerRect = makeRect({
      top: 120,
      bottom: 176,
      left: 600,
      right: 780,
      width: 180,
      height: 56,
    });

    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        if (
          this.tagName === "BUTTON" &&
          this.textContent === "All Categories"
        ) {
          return triggerRect;
        }
        return makeRect({
          top: 184,
          bottom: 540,
          left: 460,
          right: 780,
          width: 320,
          height: 356,
        });
      }
    );

    render(<Harness />);
    const dialog = screen.getByRole("dialog", {
      name: "Select Torznab categories",
    });

    // Desktop: right-aligned to trigger right edge (780 - 320 = 460), no inline stretched width
    expect(dialog.style.left).toBe("460px");
    expect(dialog.style.width).toBe("");

    // Resize down to mobile viewport (390px) where trigger becomes full-width (358px)
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: 390,
    });
    triggerRect = makeRect({
      top: 160,
      bottom: 216,
      left: 16,
      right: 374,
      width: 358,
      height: 56,
    });

    act(() => {
      setState({ desktop: false });
    });

    expect(dialog.style.left).toBe("16px");
    expect(dialog.style.width).toBe("358px");
  });

  it("focuses the dialog panel instead of the filter input on coarse-pointer mobile devices", () => {
    const { matchMedia } = createMatchMediaMock({
      desktop: false,
      coarsePointer: true,
    });
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: matchMedia,
    });

    render(<Harness initialOpen={false} />);
    const trigger = screen.getByRole("button", { name: "All Categories" });
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog", {
      name: "Select Torznab categories",
    });
    const filterInput = screen.getByRole("textbox", {
      name: "Filter categories",
    });

    expect(document.activeElement).toBe(dialog);
    expect(document.activeElement).not.toBe(filterInput);

    // Users can still explicitly focus and type in the filter input
    fireEvent.focus(filterInput);
    fireEvent.change(filterInput, { target: { value: "Movies" } });
    expect(filterInput).toHaveValue("Movies");
  });

  it("avoids auto-focusing the filter input on narrow touch viewports when matchMedia is unavailable", () => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: undefined,
    });
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: 390,
    });
    Object.defineProperty(navigator, "maxTouchPoints", {
      writable: true,
      configurable: true,
      value: 5,
    });

    render(<Harness />);
    const dialog = screen.getByRole("dialog", {
      name: "Select Torznab categories",
    });
    const filterInput = screen.getByRole("textbox", {
      name: "Filter categories",
    });

    expect(document.activeElement).toBe(dialog);
    expect(document.activeElement).not.toBe(filterInput);
  });

  it("auto-focuses the filter input on desktop non-touch devices", () => {
    const { matchMedia } = createMatchMediaMock({
      desktop: true,
      coarsePointer: false,
    });
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: matchMedia,
    });

    render(<Harness initialOpen={false} />);
    const trigger = screen.getByRole("button", { name: "All Categories" });
    fireEvent.click(trigger);

    const filterInput = screen.getByRole("textbox", {
      name: "Filter categories",
    });
    expect(document.activeElement).toBe(filterInput);
  });
});
