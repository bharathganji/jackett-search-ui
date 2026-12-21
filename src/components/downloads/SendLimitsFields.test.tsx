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

    fireEvent.change(screen.getByLabelText(/Ratio Limit/i), {
      target: { value: "-1" },
    });
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
});
