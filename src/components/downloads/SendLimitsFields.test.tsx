import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { BYTES_PER_MIB } from "@/lib/torrentLimits";

import { SendLimitsFields } from "./SendLimitsFields";

describe("SendLimitsFields", () => {
  it("renders Tracker H&R badge and prefills values", () => {
    const onPatch = vi.fn();
    render(
      <SendLimitsFields
        override={{
          ratioLimit: 1.5,
          seedingTimeLimit: 4320,
          downloadLimit: 10 * BYTES_PER_MIB,
          uploadLimit: 2 * BYTES_PER_MIB,
        }}
        hasTrackerHr
        onPatchOverride={onPatch}
      />
    );

    expect(screen.getByText(/Tracker H&R/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Ratio Limit/i)).toHaveValue(1.5);
    expect(screen.getByLabelText(/Seed Time/i)).toHaveValue(4320);
    expect(screen.getByLabelText(/Download Limit/i)).toHaveValue(10);
    expect(screen.getByLabelText(/Upload Limit/i)).toHaveValue(2);

    fireEvent.change(screen.getByLabelText(/Download Limit/i), {
      target: { value: "5" },
    });
    expect(onPatch).toHaveBeenCalledWith({ downloadLimit: 5 * BYTES_PER_MIB });

    const ratioInput = screen.getByLabelText(/Ratio Limit/i);
    const seedInput = screen.getByLabelText(/Seed Time/i);

    fireEvent.change(seedInput, {
      target: { value: "1.5" },
    });
    expect(seedInput).toHaveAttribute("aria-invalid", "true");
    expect(ratioInput).not.toHaveAttribute("aria-invalid");
    const seedErrId = seedInput.getAttribute("aria-describedby");
    expect(seedErrId).toBeTruthy();
    const seedStatus = document.getElementById(seedErrId!);
    expect(seedStatus).toHaveAttribute("role", "status");
    expect(seedStatus).toHaveAttribute("aria-live", "polite");
    expect(seedStatus).toHaveTextContent("Must be a whole number >= 0");

    fireEvent.change(ratioInput, {
      target: { value: "-1" },
    });
    expect(ratioInput).toHaveAttribute("aria-invalid", "true");
    const ratioErrId = ratioInput.getAttribute("aria-describedby");
    expect(ratioErrId).toBeTruthy();
    expect(ratioErrId).not.toBe(seedErrId);
    expect(document.getElementById(ratioErrId!)).toHaveTextContent(
      "Must be 0 or greater"
    );

    // Fixing Ratio Limit clears only Ratio Limit error while preserving Seed Time error
    fireEvent.change(ratioInput, {
      target: { value: "2" },
    });
    expect(ratioInput).not.toHaveAttribute("aria-invalid");
    expect(ratioInput).not.toHaveAttribute("aria-describedby");
    expect(seedInput).toHaveAttribute("aria-invalid", "true");
  });
});
