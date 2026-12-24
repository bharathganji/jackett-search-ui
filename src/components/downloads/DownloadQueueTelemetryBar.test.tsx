import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DownloadQueueTelemetryBar } from "./DownloadQueueTelemetryBar";

describe("DownloadQueueTelemetryBar", () => {
  it("returns null when there are no metrics and no alt-speed toggle", () => {
    const { container } = render(
      <DownloadQueueTelemetryBar
        telemetry={{
          downloadSpeed: null,
          uploadSpeed: null,
          freeSpaceBytes: null,
          altSpeedEnabled: null,
        }}
        altSpeedPending={false}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders transfer speeds, free disk space, and toggles alt speed", async () => {
    const user = userEvent.setup();
    const onToggleAltSpeed = vi.fn();

    render(
      <DownloadQueueTelemetryBar
        telemetry={{
          downloadSpeed: 5 * 1024 * 1024,
          uploadSpeed: 512 * 1024,
          freeSpaceBytes: 100 * 1024 ** 3,
          altSpeedEnabled: true,
        }}
        altSpeedPending={false}
        onToggleAltSpeed={onToggleAltSpeed}
      />
    );

    expect(screen.getByText(/↓ 5\.0 MB\/s/i)).toBeInTheDocument();
    expect(screen.getByText(/↑ 512 KB\/s/i)).toBeInTheDocument();
    expect(screen.getByText(/100\.00 GB free/i)).toBeInTheDocument();

    const btn = screen.getByRole("button", { name: /Alt Speed: On/i });
    expect(btn).toHaveAttribute("aria-pressed", "true");
    await user.click(btn);
    expect(onToggleAltSpeed).toHaveBeenCalledTimes(1);
  });

  it("disables the alt-speed toggle button while pending", () => {
    render(
      <DownloadQueueTelemetryBar
        telemetry={{
          downloadSpeed: null,
          uploadSpeed: null,
          freeSpaceBytes: null,
          altSpeedEnabled: false,
        }}
        altSpeedPending={true}
        onToggleAltSpeed={vi.fn()}
      />
    );

    const btn = screen.getByRole("button", { name: /Alt Speed: Off/i });
    expect(btn).not.toBeDisabled();
    expect(btn).toHaveAttribute("aria-disabled", "true");
    expect(btn).toHaveAttribute("aria-busy", "true");
    expect(btn).toHaveAttribute("aria-pressed", "false");
  });
});
