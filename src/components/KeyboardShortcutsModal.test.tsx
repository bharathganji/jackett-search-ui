import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LiveAnnouncerProvider } from "@/components/LiveAnnouncer";
import {
  TOAST_AUTO_DISMISS_DISABLED_STORAGE_KEY,
  setToastAutoDismissDisabled,
} from "@/lib/toast";

import { KeyboardShortcutsModal } from "./KeyboardShortcutsModal";

describe("KeyboardShortcutsModal", () => {
  afterEach(() => {
    setToastAutoDismissDisabled(false);
    window.localStorage.removeItem(TOAST_AUTO_DISMISS_DISABLED_STORAGE_KEY);
  });

  it("renders both single-key shortcuts and auto-dismiss notifications switches", async () => {
    const user = userEvent.setup();
    const onToggleSingleKey = vi.fn();

    render(
      <LiveAnnouncerProvider>
        <KeyboardShortcutsModal
          open
          onClose={vi.fn()}
          singleKeyShortcutsEnabled
          onToggleSingleKeyShortcuts={onToggleSingleKey}
        />
      </LiveAnnouncerProvider>
    );

    const singleKeySwitch = screen.getByRole("switch", {
      name: /enable single-key shortcuts/i,
    });
    const autoDismissSwitch = screen.getByRole("switch", {
      name: /auto-dismiss notifications/i,
    });

    expect(singleKeySwitch).toHaveAttribute("aria-checked", "true");
    expect(autoDismissSwitch).toHaveAttribute("aria-checked", "true");

    await user.click(autoDismissSwitch);
    expect(autoDismissSwitch).toHaveAttribute("aria-checked", "false");
    await waitFor(() => {
      expect(screen.getByRole("status", { hidden: true })).toHaveTextContent(
        "Auto-dismiss notifications disabled"
      );
    });
  });

  it("exposes a keyboard-focusable shortcut list region and renders contrast-safe disabled rows with Disabled pills", async () => {
    const user = userEvent.setup();

    render(
      <LiveAnnouncerProvider>
        <KeyboardShortcutsModal
          open
          onClose={vi.fn()}
          singleKeyShortcutsEnabled={false}
          onToggleSingleKeyShortcuts={vi.fn()}
        />
      </LiveAnnouncerProvider>
    );

    const listRegion = screen.getByRole("region", {
      name: "Keyboard shortcuts list",
    });
    expect(listRegion).toHaveAttribute("tabindex", "0");
    expect(listRegion.className).toContain("focus-visible:ring-inset");

    // Tab through modal controls into the scrollable shortcut list region
    await user.tab(); // single-key switch
    await user.tab(); // auto-dismiss switch
    await user.tab(); // shortcut list region
    expect(document.activeElement).toBe(listRegion);

    // Disabled rows must not use opacity-50 and must show strikethrough + Disabled pill
    const disabledPills = screen.getAllByText("Disabled");
    expect(disabledPills).toHaveLength(9);

    const singleKeyDesc = screen.getByText("Focus fuzzy results filter");
    expect(singleKeyDesc).toHaveClass("text-muted-foreground", "line-through");
    expect(singleKeyDesc.closest("li")?.className).not.toContain("opacity-50");

    // Modifier-based Incognito shortcut stays active when single-key shortcuts are disabled
    const incognitoDesc = screen.getByText(/toggle incognito mode/i);
    expect(incognitoDesc).not.toHaveClass("line-through");
    expect(screen.getByText("Alt+Shift+I")).toBeInTheDocument();

    const dialog = screen.getByRole("dialog", { name: "Keyboard Shortcuts" });
    const axeResults = await axe.run(dialog);
    expect(axeResults.violations).toHaveLength(0);
  });
});
