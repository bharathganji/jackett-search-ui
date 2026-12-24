import { useRef, useState } from "react";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ModalDialog } from "./modal-dialog";
import {
  PopoverDialog,
  type PopoverPlacement,
  type ResolvedPopoverSide,
} from "./popover-dialog";

function Harness({
  placement,
  onResolvedPlacementChange,
  initialOpen = false,
}: {
  placement?: PopoverPlacement | undefined;
  onResolvedPlacementChange?: ((side: ResolvedPopoverSide) => void) | undefined;
  initialOpen?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <div>
      <button ref={triggerRef} type="button" onClick={() => setOpen((v) => !v)}>
        Toggle
      </button>
      <PopoverDialog
        open={open}
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        ariaLabel="Test popover"
        placement={placement}
        onResolvedPlacementChange={onResolvedPlacementChange}
      >
        <button type="button">Inner action</button>
      </PopoverDialog>
    </div>
  );
}

describe("PopoverDialog", () => {
  const originalInnerHeight = window.innerHeight;

  afterEach(() => {
    Object.defineProperty(window, "innerHeight", {
      writable: true,
      configurable: true,
      value: originalInnerHeight,
    });
    vi.restoreAllMocks();
  });

  it("opens, focuses first focusable control, and restores focus to trigger on Escape", () => {
    render(<Harness />);
    const toggle = screen.getByRole("button", { name: "Toggle" });
    fireEvent.click(toggle);

    const inner = screen.getByRole("button", { name: "Inner action" });
    expect(document.activeElement).toBe(inner);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(toggle);
  });

  it("falls back safely to bottom for auto placement when jsdom returns zero rects", () => {
    const onResolved = vi.fn();
    render(
      <Harness
        initialOpen
        placement="auto"
        onResolvedPlacementChange={onResolved}
      />
    );

    const dialog = screen.getByRole("dialog", { name: "Test popover" });
    expect(dialog).toHaveAttribute("data-placement", "bottom");
    expect(dialog).toHaveClass("overflow-y-auto");
    expect(dialog.style.position).toBe("fixed");
    expect(dialog.parentElement).toBe(document.body);
    expect(onResolved).toHaveBeenCalledWith("bottom");
  });

  it("resolves downward and clamps maxHeight when trigger is near the top of a 320x568 viewport", () => {
    Object.defineProperty(window, "innerHeight", {
      writable: true,
      configurable: true,
      value: 568,
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        if (this.tagName === "BUTTON" && this.textContent === "Toggle") {
          return {
            top: 137,
            bottom: 169,
            left: 16,
            right: 200,
            width: 184,
            height: 32,
            x: 16,
            y: 137,
            toJSON: () => {},
          } as DOMRect;
        }
        return {
          top: 0,
          bottom: 417,
          left: 0,
          right: 300,
          width: 300,
          height: 417,
          x: 0,
          y: 0,
          toJSON: () => {},
        } as DOMRect;
      }
    );

    const onResolved = vi.fn();
    render(
      <Harness
        initialOpen
        placement="auto"
        onResolvedPlacementChange={onResolved}
      />
    );

    const dialog = screen.getByRole("dialog", { name: "Test popover" });
    expect(dialog).toHaveAttribute("data-placement", "bottom");
    expect(dialog.style.maxHeight).toBe("379px");
    expect(onResolved).toHaveBeenCalledWith("bottom");
  });

  it("resolves upward when trigger is near the bottom of the viewport", () => {
    Object.defineProperty(window, "innerHeight", {
      writable: true,
      configurable: true,
      value: 800,
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        if (this.tagName === "BUTTON" && this.textContent === "Toggle") {
          return {
            top: 740,
            bottom: 772,
            left: 16,
            right: 200,
            width: 184,
            height: 32,
            x: 16,
            y: 740,
            toJSON: () => {},
          } as DOMRect;
        }
        return {
          top: 0,
          bottom: 360,
          left: 0,
          right: 300,
          width: 300,
          height: 360,
          x: 0,
          y: 0,
          toJSON: () => {},
        } as DOMRect;
      }
    );

    const onResolved = vi.fn();
    render(
      <Harness
        initialOpen
        placement="auto"
        onResolvedPlacementChange={onResolved}
      />
    );

    const dialog = screen.getByRole("dialog", { name: "Test popover" });
    expect(dialog).toHaveAttribute("data-placement", "top");
    expect(dialog).toHaveClass("overflow-y-auto");
    expect(dialog.style.position).toBe("fixed");
    expect(dialog.style.bottom).toBe("68px");
    expect(onResolved).toHaveBeenCalledWith("top");
  });

  it("clamps horizontal overflow inside a narrow 320px viewport on both left and right edges", () => {
    const originalInnerWidth = window.innerWidth;
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: 320,
    });
    Object.defineProperty(window, "innerHeight", {
      writable: true,
      configurable: true,
      value: 568,
    });

    // Case 1: panel overflows past left edge (-40px)
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        if (this.tagName === "BUTTON" && this.textContent === "Toggle") {
          return {
            top: 40,
            bottom: 72,
            left: 16,
            right: 96,
            width: 80,
            height: 32,
            x: 16,
            y: 40,
            toJSON: () => {},
          } as DOMRect;
        }
        return {
          top: 80,
          bottom: 280,
          left: -40,
          right: 260,
          width: 300,
          height: 200,
          x: -40,
          y: 80,
          toJSON: () => {},
        } as DOMRect;
      }
    );

    const { unmount } = render(<Harness initialOpen placement="bottom" />);
    const dialog = screen.getByRole("dialog", { name: "Test popover" });
    expect(dialog.style.position).toBe("fixed");
    expect(dialog.style.maxWidth).toContain("100vw");
    // 320px viewport - 12px margin - 296px clamped width = 12px left
    expect(dialog.style.left).toBe("12px");
    unmount();

    // Case 2: trigger near right edge in 320px viewport clamps left inside margins
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        if (this.tagName === "BUTTON" && this.textContent === "Toggle") {
          return {
            top: 40,
            bottom: 72,
            left: 220,
            right: 300,
            width: 80,
            height: 32,
            x: 220,
            y: 40,
            toJSON: () => {},
          } as DOMRect;
        }
        return {
          top: 80,
          bottom: 280,
          left: 220,
          right: 420,
          width: 200,
          height: 200,
          x: 220,
          y: 80,
          toJSON: () => {},
        } as DOMRect;
      }
    );

    render(<Harness initialOpen placement="bottom" />);
    const dialogRight = screen.getByRole("dialog", { name: "Test popover" });
    // 320 - 12 - 200 = 108px
    expect(dialogRight.style.left).toBe("108px");
    expect(dialogRight.style.top).toBe("80px");

    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: originalInnerWidth,
    });
  });

  it("restores focus to trigger when conditionally unmounted on Escape", () => {
    function ConditionalHarness() {
      const [open, setOpen] = useState(false);
      const triggerRef = useRef<HTMLButtonElement>(null);
      return (
        <div>
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
          >
            Toggle Conditional
          </button>
          {open && (
            <PopoverDialog
              open={open}
              onClose={() => setOpen(false)}
              triggerRef={triggerRef}
              ariaLabel="Conditional popover"
            >
              <button type="button">Child Action</button>
            </PopoverDialog>
          )}
        </div>
      );
    }

    render(<ConditionalHarness />);
    const toggle = screen.getByRole("button", { name: "Toggle Conditional" });
    fireEvent.click(toggle);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Child Action" })
    );

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(toggle);
  });

  it("closes only the nested PopoverDialog on Escape while keeping parent ModalDialog open", () => {
    function NestedModalPopover() {
      const [modalOpen, setModalOpen] = useState(true);
      const [popoverOpen, setPopoverOpen] = useState(false);
      const triggerRef = useRef<HTMLButtonElement>(null);

      return (
        <ModalDialog
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          labelledBy="parent-modal-title"
        >
          <div>
            <h2 id="parent-modal-title">Parent modal</h2>
            <button
              ref={triggerRef}
              type="button"
              onClick={() => setPopoverOpen(true)}
            >
              Open nested popover
            </button>
            <PopoverDialog
              open={popoverOpen}
              onClose={() => setPopoverOpen(false)}
              triggerRef={triggerRef}
              ariaLabel="Nested popover"
            >
              <button type="button">Nested action</button>
            </PopoverDialog>
          </div>
        </ModalDialog>
      );
    }

    render(<NestedModalPopover />);
    const openBtn = screen.getByRole("button", { name: "Open nested popover" });
    fireEvent.click(openBtn);
    const nestedDialog = screen.getByRole("dialog", { name: "Nested popover" });
    expect(nestedDialog).toBeInTheDocument();
    // Portals inside the parent modal's [data-modal-portal] container so it is not marked inert
    expect(nestedDialog.closest("[data-modal-portal]")).not.toBeNull();
    expect(nestedDialog.closest("[inert]")).toBeNull();

    // First Escape closes only the nested popover
    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: "Nested popover" })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("dialog", { name: "Parent modal" })
    ).toBeInTheDocument();
    expect(document.activeElement).toBe(openBtn);

    // Second Escape closes the parent modal
    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: "Parent modal" })
    ).not.toBeInTheDocument();
  });

  it("moves Tab from last popover control to next control after trigger and Shift+Tab from first control back to trigger", () => {
    function TabOrderHarness() {
      const [open, setOpen] = useState(false);
      const triggerRef = useRef<HTMLButtonElement>(null);
      return (
        <div>
          <button type="button">Before trigger</button>
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
          >
            Open popover
          </button>
          <button type="button">After trigger</button>
          <PopoverDialog
            open={open}
            onClose={() => setOpen(false)}
            triggerRef={triggerRef}
            ariaLabel="Tab order popover"
          >
            <button type="button">First inner</button>
            <button type="button">Last inner</button>
          </PopoverDialog>
        </div>
      );
    }

    render(<TabOrderHarness />);
    const trigger = screen.getByRole("button", { name: "Open popover" });
    const afterTrigger = screen.getByRole("button", { name: "After trigger" });

    fireEvent.click(trigger);
    const firstInner = screen.getByRole("button", { name: "First inner" });
    expect(document.activeElement).toBe(firstInner);

    // Shift+Tab from first inner returns to trigger and closes popover
    fireEvent.keyDown(firstInner, { key: "Tab", shiftKey: true });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);

    // Reopen, focus last inner, press Tab -> closes and focuses After trigger
    fireEvent.click(trigger);
    const lastInnerAgain = screen.getByRole("button", { name: "Last inner" });
    lastInnerAgain.focus();
    fireEvent.keyDown(lastInnerAgain, { key: "Tab" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(afterTrigger);
  });

  it("handles Tab and Shift+Tab when popover has no focusable children or trigger is last tabbable control", () => {
    function EmptyLastHarness() {
      const [open, setOpen] = useState(false);
      const triggerRef = useRef<HTMLButtonElement>(null);
      return (
        <div>
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
          >
            Last trigger
          </button>
          <PopoverDialog
            open={open}
            onClose={() => setOpen(false)}
            triggerRef={triggerRef}
            ariaLabel="Empty popover"
          >
            <p>Read-only information</p>
          </PopoverDialog>
        </div>
      );
    }

    render(<EmptyLastHarness />);
    const trigger = screen.getByRole("button", { name: "Last trigger" });
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Empty popover" });
    expect(document.activeElement).toBe(dialog);

    // Tab when trigger is the final tabbable element closes without preventing default
    // so focus can advance naturally to browser chrome
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).not.toBe(trigger);

    // Shift+Tab from empty panel closes and returns focus to trigger
    fireEvent.click(trigger);
    const dialogAgain = screen.getByRole("dialog", { name: "Empty popover" });
    expect(document.activeElement).toBe(dialogAgain);
    fireEvent.keyDown(dialogAgain, { key: "Tab", shiftKey: true });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });

  it("keeps Tab order inside parent ModalDialog for nested PopoverDialog", () => {
    function NestedTabHarness() {
      const [modalOpen, setModalOpen] = useState(true);
      const [popoverOpen, setPopoverOpen] = useState(false);
      const triggerRef = useRef<HTMLButtonElement>(null);

      return (
        <div>
          <button type="button">Outside modal</button>
          <ModalDialog
            open={modalOpen}
            onClose={() => setModalOpen(false)}
            labelledBy="nested-modal-title"
          >
            <div>
              <h2 id="nested-modal-title">Parent modal</h2>
              <button
                ref={triggerRef}
                type="button"
                onClick={() => setPopoverOpen(true)}
              >
                Open nested
              </button>
              <button type="button">Next in modal</button>
              <PopoverDialog
                open={popoverOpen}
                onClose={() => setPopoverOpen(false)}
                triggerRef={triggerRef}
                ariaLabel="Nested tab popover"
              >
                <button type="button">Nested only action</button>
              </PopoverDialog>
            </div>
          </ModalDialog>
        </div>
      );
    }

    render(<NestedTabHarness />);
    const openBtn = screen.getByRole("button", { name: "Open nested" });
    const nextInModal = screen.getByRole("button", { name: "Next in modal" });

    fireEvent.click(openBtn);
    const nestedAction = screen.getByRole("button", {
      name: "Nested only action",
    });
    expect(document.activeElement).toBe(nestedAction);

    // Tab from last nested popover control moves to next control inside modal
    fireEvent.keyDown(nestedAction, { key: "Tab" });
    expect(
      screen.queryByRole("dialog", { name: "Nested tab popover" })
    ).not.toBeInTheDocument();
    expect(document.activeElement).toBe(nextInModal);
    expect(
      screen.getByRole("dialog", { name: "Parent modal" })
    ).toBeInTheDocument();

    // Shift+Tab returns to nested trigger
    fireEvent.click(openBtn);
    const nestedActionAgain = screen.getByRole("button", {
      name: "Nested only action",
    });
    fireEvent.keyDown(nestedActionAgain, { key: "Tab", shiftKey: true });
    expect(
      screen.queryByRole("dialog", { name: "Nested tab popover" })
    ).not.toBeInTheDocument();
    expect(document.activeElement).toBe(openBtn);
  });

  it("closes when focus leaves the popover with null relatedTarget", () => {
    const rafSpy = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((cb) => {
        cb(0);
        return 1;
      });

    render(<Harness initialOpen />);
    const inner = screen.getByRole("button", { name: "Inner action" });
    expect(document.activeElement).toBe(inner);

    inner.blur();
    fireEvent.focusOut(inner, { relatedTarget: null });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    rafSpy.mockRestore();
  });

  it("registers passive capture scroll listener, coalesces burst scrolls via rAF, cancels on close, and avoids inline style mutations", () => {
    const addListenerSpy = vi.spyOn(window, "addEventListener");
    const queuedFrames = new Map<number, FrameRequestCallback>();
    let nextFrameId = 1;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      const id = nextFrameId++;
      queuedFrames.set(id, cb);
      return id;
    });
    const cancelRafSpy = vi
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation((id) => {
        queuedFrames.delete(id);
      });

    Object.defineProperty(window, "innerHeight", {
      writable: true,
      configurable: true,
      value: 800,
    });

    let triggerTop = 100;
    const getRectSpy = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        if (this.tagName === "BUTTON" && this.textContent === "Toggle") {
          return {
            top: triggerTop,
            bottom: triggerTop + 32,
            left: 16,
            right: 200,
            width: 184,
            height: 32,
            x: 16,
            y: triggerTop,
            toJSON: () => {},
          } as DOMRect;
        }
        return {
          top: 0,
          bottom: 200,
          left: 0,
          right: 260,
          width: 260,
          height: 200,
          x: 0,
          y: 0,
          toJSON: () => {},
        } as DOMRect;
      });

    const onResolved = vi.fn();
    render(
      <Harness
        initialOpen
        placement="auto"
        onResolvedPlacementChange={onResolved}
      />
    );

    const dialog = screen.getByRole("dialog", { name: "Test popover" });

    // Passive capture scroll listener registered
    expect(addListenerSpy).toHaveBeenCalledWith(
      "scroll",
      expect.any(Function),
      { capture: true, passive: true }
    );

    // Track inline style mutations on transform and animation
    const styleWrites: string[] = [];
    const origTransform = Object.getOwnPropertyDescriptor(
      CSSStyleDeclaration.prototype,
      "transform"
    );
    const origAnimation = Object.getOwnPropertyDescriptor(
      CSSStyleDeclaration.prototype,
      "animation"
    );
    Object.defineProperty(dialog.style, "transform", {
      configurable: true,
      get: () => origTransform?.get?.call(dialog.style) ?? "",
      set: (val: string) => {
        styleWrites.push(`transform=${val}`);
        origTransform?.set?.call(dialog.style, val);
      },
    });
    Object.defineProperty(dialog.style, "animation", {
      configurable: true,
      get: () => origAnimation?.get?.call(dialog.style) ?? "",
      set: (val: string) => {
        styleWrites.push(`animation=${val}`);
        origAnimation?.set?.call(dialog.style, val);
      },
    });

    // Initial open reported "bottom" once
    expect(onResolved).toHaveBeenCalledTimes(1);
    expect(onResolved).toHaveBeenCalledWith("bottom");
    getRectSpy.mockClear();

    // Burst of 5 scroll events queues only 1 rAF
    for (let i = 0; i < 5; i++) {
      fireEvent.scroll(window);
    }
    expect(queuedFrames.size).toBe(1);
    expect(getRectSpy).not.toHaveBeenCalled();

    // Flush frame -> recomputes once, stays "bottom" -> onResolved NOT called again
    const firstEntry = Array.from(queuedFrames.entries())[0];
    expect(firstEntry).toBeDefined();
    const [frameId, cb] = firstEntry!;
    queuedFrames.delete(frameId);
    cb(16);

    expect(styleWrites).toEqual([]);
    expect(onResolved).toHaveBeenCalledTimes(1);

    // Scroll trigger near bottom so resolved side flips to "top" -> callback fires
    triggerTop = 740;
    fireEvent.scroll(window);
    expect(queuedFrames.size).toBe(1);
    const flipEntry = Array.from(queuedFrames.entries())[0];
    expect(flipEntry).toBeDefined();
    const [flipId, flipCb] = flipEntry!;
    queuedFrames.delete(flipId);
    flipCb(32);
    expect(onResolved).toHaveBeenCalledTimes(2);
    expect(onResolved).toHaveBeenLastCalledWith("top");

    // Queue another scroll and close before frame runs -> pending rAF cancelled
    fireEvent.scroll(window);
    expect(queuedFrames.size).toBe(1);
    const [pendingId] = Array.from(queuedFrames.keys());
    fireEvent.keyDown(document, { key: "Escape" });
    expect(cancelRafSpy).toHaveBeenCalledWith(pendingId);
    expect(queuedFrames.size).toBe(0);
  });

  it("moves focus to lazily mounted focusable child and blocks Tab dismissal while aria-busy", async () => {
    function LazyHarness({ loaded }: { loaded: boolean }) {
      const [open, setOpen] = useState(false);
      const triggerRef = useRef<HTMLButtonElement>(null);

      return (
        <div>
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
          >
            Open lazy
          </button>
          <PopoverDialog
            open={open}
            onClose={() => setOpen(false)}
            triggerRef={triggerRef}
            ariaLabel="Lazy popover"
          >
            {loaded ? (
              <input aria-label="Min size (GB)" />
            ) : (
              <div role="status" aria-live="polite" aria-busy="true">
                Loading custom range...
              </div>
            )}
          </PopoverDialog>
        </div>
      );
    }

    const { rerender } = render(<LazyHarness loaded={false} />);
    const trigger = screen.getByRole("button", { name: "Open lazy" });
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Lazy popover" });
    expect(document.activeElement).toBe(dialog);

    // Forward Tab while aria-busy="true" keeps dialog open
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(
      screen.getByRole("dialog", { name: "Lazy popover" })
    ).toBeInTheDocument();

    // Finish loading while focus is still on dialog -> MutationObserver moves focus to input
    rerender(<LazyHarness loaded={true} />);
    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("textbox", { name: "Min size (GB)" })
      );
    });
  });

  it("closes on Shift+Tab while aria-busy and restores focus to trigger", () => {
    function BusyHarness() {
      const [open, setOpen] = useState(false);
      const triggerRef = useRef<HTMLButtonElement>(null);
      return (
        <div>
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
          >
            Open busy
          </button>
          <PopoverDialog
            open={open}
            onClose={() => setOpen(false)}
            triggerRef={triggerRef}
            ariaLabel="Busy popover"
          >
            <div role="status" aria-busy="true">
              Loading...
            </div>
          </PopoverDialog>
        </div>
      );
    }

    render(<BusyHarness />);
    const trigger = screen.getByRole("button", { name: "Open busy" });
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Busy popover" });
    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(
      screen.queryByRole("dialog", { name: "Busy popover" })
    ).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });

  it("does not steal focus when user moves focus away before lazy child mounts", async () => {
    function ExternalFocusHarness({ loaded }: { loaded: boolean }) {
      const [open, setOpen] = useState(true);
      const triggerRef = useRef<HTMLButtonElement>(null);
      return (
        <div>
          <button ref={triggerRef} type="button">
            Trigger
          </button>
          <PopoverDialog
            open={open}
            onClose={() => setOpen(false)}
            triggerRef={triggerRef}
            ariaLabel="No-steal popover"
          >
            {loaded ? (
              <input aria-label="Late input" />
            ) : (
              <div role="status" aria-busy="true">
                Loading...
              </div>
            )}
          </PopoverDialog>
        </div>
      );
    }

    const { rerender } = render(<ExternalFocusHarness loaded={false} />);
    const trigger = screen.getByRole("button", { name: "Trigger" });
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    rerender(<ExternalFocusHarness loaded={true} />);
    const lateInput = await screen.findByRole("textbox", {
      name: "Late input",
    });
    expect(lateInput).toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });

  it('focuses the dialog panel instead of inner inputs when initialFocus="panel" and restores focus on Shift+Tab', () => {
    function PanelFocusHarness() {
      const [open, setOpen] = useState(false);
      const triggerRef = useRef<HTMLButtonElement>(null);
      const inputRef = useRef<HTMLInputElement>(null);
      return (
        <div>
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
          >
            Open panel focus
          </button>
          <PopoverDialog
            open={open}
            onClose={() => setOpen(false)}
            triggerRef={triggerRef}
            initialFocus="panel"
            initialFocusRef={inputRef}
            ariaLabel="Panel focus popover"
          >
            <input ref={inputRef} type="text" aria-label="Filter text" />
            <button type="button">Action</button>
          </PopoverDialog>
        </div>
      );
    }

    render(<PanelFocusHarness />);
    const trigger = screen.getByRole("button", { name: "Open panel focus" });
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Panel focus popover" });
    const input = screen.getByRole("textbox", { name: "Filter text" });
    expect(document.activeElement).toBe(dialog);
    expect(document.activeElement).not.toBe(input);

    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(
      screen.queryByRole("dialog", { name: "Panel focus popover" })
    ).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });
});
