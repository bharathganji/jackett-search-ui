import { useRef, useState } from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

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
    expect(dialog).toHaveClass("top-full", "mt-2", "overflow-y-auto");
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
    expect(dialog).toHaveClass("bottom-full", "mb-2", "overflow-y-auto");
    expect(onResolved).toHaveBeenCalledWith("top");
  });
});
