import { useRef, useState } from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ModalDialog } from "./modal-dialog";

function NestedModalHarness() {
  const [outerOpen, setOuterOpen] = useState(false);
  const [innerOpen, setInnerOpen] = useState(false);
  const outerTriggerRef = useRef<HTMLButtonElement>(null);
  const innerTriggerRef = useRef<HTMLButtonElement>(null);

  return (
    <div>
      <div data-modal-app-root>
        <button
          ref={outerTriggerRef}
          type="button"
          onClick={() => setOuterOpen(true)}
        >
          Open Outer
        </button>
      </div>

      <ModalDialog
        open={outerOpen}
        onClose={() => setOuterOpen(false)}
        labelledBy="outer-title"
        restoreFocusTo={outerTriggerRef}
      >
        <h2 id="outer-title">Outer Dialog</h2>
        <button
          ref={innerTriggerRef}
          type="button"
          onClick={() => setInnerOpen(true)}
        >
          Open Inner
        </button>
        <button type="button" onClick={() => setOuterOpen(false)}>
          Close Outer
        </button>
      </ModalDialog>

      <ModalDialog
        open={innerOpen}
        onClose={() => setInnerOpen(false)}
        labelledBy="inner-title"
        restoreFocusTo={innerTriggerRef}
      >
        <h2 id="inner-title">Inner Dialog</h2>
        <button type="button" onClick={() => setInnerOpen(false)}>
          Close Inner
        </button>
      </ModalDialog>
    </div>
  );
}

describe("ModalDialog", () => {
  it("traps focus with Tab/Shift+Tab, stacks nested modals with inert, closes only topmost on Escape, and restores focus", async () => {
    const user = userEvent.setup();
    render(<NestedModalHarness />);

    const appRoot = document.querySelector("[data-modal-app-root]")!;
    const openOuterBtn = screen.getByRole("button", { name: "Open Outer" });

    expect(appRoot).not.toHaveAttribute("inert");

    await user.click(openOuterBtn);
    expect(
      screen.getByRole("dialog", { name: "Outer Dialog" })
    ).toBeInTheDocument();
    expect(appRoot).toHaveAttribute("inert");

    // Tab wraps within outer modal
    const openInnerBtn = screen.getByRole("button", { name: "Open Inner" });
    const closeOuterBtn = screen.getByRole("button", { name: "Close Outer" });
    closeOuterBtn.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(openInnerBtn);

    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(closeOuterBtn);

    // Open nested inner modal
    await user.click(openInnerBtn);
    expect(
      screen.getByRole("dialog", { name: "Inner Dialog" })
    ).toBeInTheDocument();

    // First Escape closes ONLY inner modal
    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: "Inner Dialog" })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("dialog", { name: "Outer Dialog" })
    ).toBeInTheDocument();
    expect(appRoot).toHaveAttribute("inert");
    expect(document.activeElement).toBe(openInnerBtn);

    // Second Escape closes outer modal, removes inert, restores focus to outer trigger
    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: "Outer Dialog" })
    ).not.toBeInTheDocument();
    expect(appRoot).not.toHaveAttribute("inert");
    expect(document.activeElement).toBe(openOuterBtn);
  });
});
