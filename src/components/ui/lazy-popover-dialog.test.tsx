import { type ReactElement, Suspense, lazy, useRef, useState } from "react";

import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { LiveAnnouncerProvider } from "@/components/LiveAnnouncer";
import { PopoverTriggerButton } from "@/components/ui/popover-trigger";

import { LazyPopoverDialog } from "./lazy-popover-dialog";

describe("LazyPopoverDialog", () => {
  it("mounts the dialog synchronously while the lazy body is suspended, supports Escape during suspension, and transfers focus on resolve", async () => {
    const user = userEvent.setup();
    let resolveBody: ((mod: { default: () => ReactElement }) => void) | null =
      null;

    const DeferredBody = lazy(
      () =>
        new Promise<{ default: () => ReactElement }>((resolve) => {
          resolveBody = resolve;
        })
    );

    function Harness() {
      const [open, setOpen] = useState(false);
      const triggerRef = useRef<HTMLButtonElement>(null);
      return (
        <LiveAnnouncerProvider>
          <PopoverTriggerButton
            ref={triggerRef}
            open={open}
            controlsId="lazy-pop"
            onClick={() => setOpen((p) => !p)}
          >
            Open lazy popover
          </PopoverTriggerButton>
          <LazyPopoverDialog
            open={open}
            onClose={() => setOpen(false)}
            triggerRef={triggerRef}
            id="lazy-pop"
            ariaLabel="Lazy test popover"
            loadingMessage="Loading lazy popover..."
          >
            <DeferredBody />
          </LazyPopoverDialog>
        </LiveAnnouncerProvider>
      );
    }

    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Open lazy popover" });
    await user.click(trigger);

    // Dialog exists synchronously while suspended, with aria-controls resolving
    const dialog = screen.getByRole("dialog", { name: "Lazy test popover" });
    expect(dialog).toHaveAttribute("id", "lazy-pop");
    expect(trigger).toHaveAttribute("aria-controls", "lazy-pop");
    expect(dialog.querySelector('[aria-busy="true"]')).toHaveTextContent(
      "Loading lazy popover..."
    );

    // Pressing Escape while still suspended closes the dialog and restores focus to trigger
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);

    // Reopen and resolve the lazy body -> focus moves into the first focusable control
    await user.click(trigger);
    expect(
      screen.getByRole("dialog", { name: "Lazy test popover" })
    ).toBeInTheDocument();

    await act(async () => {
      resolveBody?.({
        default: () => (
          <div>
            <Suspense fallback={null}>
              <button type="button">First action</button>
            </Suspense>
          </div>
        ),
      });
    });

    const firstAction = await screen.findByRole("button", {
      name: "First action",
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(firstAction);
    });
  });
});
