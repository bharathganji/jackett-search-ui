import { render, screen } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";

import { TorrentLimitFieldGroup } from "./TorrentLimitFieldGroup";

describe("TorrentLimitFieldGroup", () => {
  it("links invalid inputs to per-field inline alerts via aria-invalid and aria-describedby", async () => {
    const { container } = render(
      <TorrentLimitFieldGroup
        ratioLimit="-1"
        seedTimeLimit="1.5"
        downloadLimit=""
        uploadLimit=""
        errors={{
          ratio: "Must be 0 or greater",
          seedTime: "Must be a whole number >= 0",
        }}
        onRatioChange={vi.fn()}
        onSeedTimeChange={vi.fn()}
        onDownloadLimitChange={vi.fn()}
        onUploadLimitChange={vi.fn()}
      />
    );

    const ratioInput = screen.getByLabelText("Ratio Limit");
    const seedInput = screen.getByLabelText("Seed Time (min)");
    const dlInput = screen.getByLabelText("Download Limit (MB/s)");
    const ulInput = screen.getByLabelText("Upload Limit (MB/s)");

    expect(ratioInput).toHaveAttribute("aria-invalid", "true");
    expect(seedInput).toHaveAttribute("aria-invalid", "true");
    expect(dlInput).not.toHaveAttribute("aria-invalid");
    expect(ulInput).not.toHaveAttribute("aria-invalid");

    const ratioDescId = ratioInput.getAttribute("aria-describedby");
    const seedDescId = seedInput.getAttribute("aria-describedby");
    expect(ratioDescId).toBeTruthy();
    expect(seedDescId).toBeTruthy();
    expect(ratioDescId).not.toBe(seedDescId);

    const ratioAlert = document.getElementById(ratioDescId!);
    const seedAlert = document.getElementById(seedDescId!);
    expect(ratioAlert).toHaveAttribute("role", "alert");
    expect(ratioAlert).toHaveAttribute("aria-live", "polite");
    expect(ratioAlert).toHaveTextContent("Must be 0 or greater");
    expect(seedAlert).toHaveAttribute("role", "alert");
    expect(seedAlert).toHaveTextContent("Must be a whole number >= 0");

    const results = await axe.run(container);
    expect(results.violations).toHaveLength(0);
  });
});
