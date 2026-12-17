import { useRef } from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { getFocusableElements, useFocusTrap } from "./useFocusTrap";

function TrapHarness({
  withHiddenAncestor = false,
}: {
  withHiddenAncestor?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap({ active: true, containerRef: ref });

  return (
    <div ref={ref} role="dialog" aria-label="Test trap">
      <button type="button">First</button>
      <div role="radiogroup" aria-label="Mode">
        <input type="radio" name="mode" value="a" aria-label="Mode A" />
        <input
          type="radio"
          name="mode"
          value="b"
          defaultChecked
          aria-label="Mode B"
        />
      </div>
      {withHiddenAncestor && (
        <div aria-hidden="true">
          <button type="button">Hidden Action</button>
        </div>
      )}
      <div hidden>
        <button type="button">Native Hidden</button>
      </div>
      <button type="button">Last</button>
    </div>
  );
}

describe("useFocusTrap", () => {
  it("collapses named radio groups to the checked radio when wrapping focus", () => {
    render(<TrapHarness />);

    const dialog = screen.getByRole("dialog", { name: "Test trap" });
    const first = screen.getByRole("button", { name: "First" });
    const modeA = screen.getByRole("radio", { name: "Mode A" });
    const modeB = screen.getByRole("radio", { name: "Mode B" });
    const last = screen.getByRole("button", { name: "Last" });

    const focusables = getFocusableElements(dialog);
    expect(focusables).toContain(modeB);
    expect(focusables).not.toContain(modeA);

    // Tab from Last wraps to First
    last.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(first);

    // Shift+Tab from First wraps to Last
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it("excludes controls inside hidden or aria-hidden ancestors from wrap targets", () => {
    render(<TrapHarness withHiddenAncestor={true} />);

    const dialog = screen.getByRole("dialog", { name: "Test trap" });
    const first = screen.getByRole("button", { name: "First" });
    const last = screen.getByRole("button", { name: "Last" });

    const focusables = getFocusableElements(dialog);
    expect(focusables.map((el) => el.textContent)).toEqual([
      "First",
      "",
      "Last",
    ]);

    last.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(first);

    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
  });
});
