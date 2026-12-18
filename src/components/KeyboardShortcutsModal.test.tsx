import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
});
