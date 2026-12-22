import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { QueueOrganizeLimitsGrid } from "./QueueOrganizeLimitsGrid";

describe("QueueOrganizeLimitsGrid", () => {
  it("renders 2x2 inputs and forwards change callbacks", () => {
    const onRatio = vi.fn();
    const onSeed = vi.fn();
    const onDl = vi.fn();
    const onUl = vi.fn();

    render(
      <QueueOrganizeLimitsGrid
        id="org-1"
        ratioLimit="1.5"
        seedTimeLimit="1440"
        downloadLimit="10"
        uploadLimit="2"
        disabled={false}
        error="Invalid value"
        onRatioChange={onRatio}
        onSeedTimeChange={onSeed}
        onDownloadLimitChange={onDl}
        onUploadLimitChange={onUl}
      />
    );

    fireEvent.change(screen.getByLabelText(/Ratio Limit/i), {
      target: { value: "2" },
    });
    fireEvent.change(screen.getByLabelText(/Seed Time/i), {
      target: { value: "720" },
    });
    fireEvent.change(screen.getByLabelText(/Download Limit/i), {
      target: { value: "5" },
    });
    fireEvent.change(screen.getByLabelText(/Upload Limit/i), {
      target: { value: "1" },
    });

    expect(onRatio).toHaveBeenCalledWith("2");
    expect(onSeed).toHaveBeenCalledWith("720");
    expect(onDl).toHaveBeenCalledWith("5");
    expect(onUl).toHaveBeenCalledWith("1");
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveAttribute("aria-atomic", "true");
    expect(status).toHaveTextContent("Invalid value");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
