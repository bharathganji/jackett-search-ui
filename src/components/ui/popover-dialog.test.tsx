import { useRef, useState } from "react";

import { fireEvent, render, screen } from "@testing-library/react";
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
});
