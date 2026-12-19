import { useState } from "react";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  BUILT_IN_QUALITY_PROFILES,
  type QualityProfile,
  cloneQualityProfileWeights,
} from "@/lib/qualityProfiles";

import { QualityProfilesTab } from "./QualityProfilesTab";

function createCustomProfile(id: string, label: string): QualityProfile {
  return {
    id: id as QualityProfile["id"],
    label,
    shortLabel: label,
    description: "Custom test profile",
    builtIn: false,
    weights: cloneQualityProfileWeights(BUILT_IN_QUALITY_PROFILES[0]!.weights),
  };
}

describe("QualityProfilesTab", () => {
  it("marks the selected profile with aria-current and restores focus after deleting a custom profile", async () => {
    const onDelete = vi.fn();

    function Harness() {
      const [profiles, setProfiles] = useState<QualityProfile[]>([
        ...BUILT_IN_QUALITY_PROFILES,
        createCustomProfile("custom_1", "My Custom 1"),
        createCustomProfile("custom_2", "My Custom 2"),
      ]);
      const [activeId, setActiveId] = useState(profiles[0]!.id);

      return (
        <QualityProfilesTab
          allProfiles={profiles}
          customProfileCount={profiles.filter((p) => !p.builtIn).length}
          activeProfileId={activeId}
          results={[]}
          onSelectActiveProfile={setActiveId}
          onDuplicateProfile={() => null}
          onUpdateProfile={vi.fn()}
          onDeleteProfile={(id) => {
            onDelete(id);
            setProfiles((prev) => prev.filter((p) => p.id !== id));
          }}
        />
      );
    }

    render(<Harness />);

    const balancedBtn = screen.getByRole("button", { name: /Balanced 1080p/i });
    expect(balancedBtn).toHaveAttribute("aria-current", "true");

    const custom1Btn = screen.getByRole("button", { name: /^My Custom 1/i });
    fireEvent.click(custom1Btn);
    expect(custom1Btn).toHaveAttribute("aria-current", "true");
    expect(balancedBtn).not.toHaveAttribute("aria-current");

    const deleteCustom1 = screen.getByRole("button", {
      name: "Delete profile My Custom 1",
    });
    fireEvent.click(deleteCustom1);
    expect(onDelete).toHaveBeenCalledWith("custom_1");

    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: /^My Custom 2/i })
      );
    });
  });
});
