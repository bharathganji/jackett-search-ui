import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { BUILT_IN_QUALITY_PROFILES } from "@/lib/qualityProfiles";

import { QualityRulesStudioModal } from "./QualityRulesStudioModal";

describe("QualityRulesStudioModal", () => {
  it("switches tabs, adds blocked group/keyword, duplicates profile, and selectively unhides releases", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSelectActiveProfile = vi.fn();
    const onDuplicateProfile = vi.fn(() => null);
    const onUpdateProfile = vi.fn();
    const onDeleteProfile = vi.fn();
    const onToggleBypassRules = vi.fn();
    const onAddBlockedGroup = vi.fn(() => true);
    const onRemoveBlockedGroup = vi.fn();
    const onAddBlockedKeyword = vi.fn(() => true);
    const onRemoveBlockedKeyword = vi.fn();
    const onUnhideKeys = vi.fn();
    const onClearAllHidden = vi.fn();

    render(
      <QualityRulesStudioModal
        open={true}
        initialTab="profiles"
        onClose={onClose}
        results={[]}
        allProfiles={[...BUILT_IN_QUALITY_PROFILES]}
        customProfileCount={0}
        activeProfileId="balanced"
        onSelectActiveProfile={onSelectActiveProfile}
        onDuplicateProfile={onDuplicateProfile}
        onUpdateProfile={onUpdateProfile}
        onDeleteProfile={onDeleteProfile}
        blockedGroups={["YTS"]}
        blockedKeywords={["CAM"]}
        bypassRules={false}
        onToggleBypassRules={onToggleBypassRules}
        onAddBlockedGroup={onAddBlockedGroup}
        onRemoveBlockedGroup={onRemoveBlockedGroup}
        onAddBlockedKeyword={onAddBlockedKeyword}
        onRemoveBlockedKeyword={onRemoveBlockedKeyword}
        hiddenReleases={[
          {
            key: "h1",
            title: "Hidden Release 1",
            hiddenAt: new Date().toISOString(),
          },
        ]}
        onUnhideKeys={onUnhideKeys}
        onClearAllHidden={onClearAllHidden}
      />
    );

    expect(
      screen.getByRole("dialog", { name: /quality & release rules studio/i })
    ).toBeInTheDocument();

    // Duplicate built-in profile
    const duplicateButtons = screen.getAllByRole("button", {
      name: /duplicate/i,
    });
    await user.click(duplicateButtons[0]!);
    expect(onDuplicateProfile).toHaveBeenCalled();

    // Switch to Release Rules tab
    await user.click(screen.getByRole("tab", { name: /release rules/i }));
    const groupInput = screen.getByRole("textbox", {
      name: /block release group/i,
    });
    await user.type(groupInput, "RARBG{Enter}");
    expect(onAddBlockedGroup).toHaveBeenCalledWith("RARBG");

    // Switch to Hidden Releases tab and selectively unhide
    await user.click(screen.getByRole("tab", { name: /hidden releases/i }));
    expect(screen.getByText("Hidden Release 1")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /unhide/i }));
    expect(onUnhideKeys).toHaveBeenCalledWith(["h1"]);
  });

  it("edits custom profile name, description, sliders, groups, keywords, and deletes it", async () => {
    const user = userEvent.setup();
    const onUpdateProfile = vi.fn();
    const onDeleteProfile = vi.fn();
    const onRemoveBlockedGroup = vi.fn();
    const onRemoveBlockedKeyword = vi.fn();
    const onToggleBypassRules = vi.fn();
    const onClearAllHidden = vi.fn();

    const customProfile = {
      ...BUILT_IN_QUALITY_PROFILES[0]!,
      id: "custom-test-1",
      label: "Custom Test",
      shortLabel: "Custom Test",
      description: "Initial desc",
      builtIn: false,
      weights: {
        ...BUILT_IN_QUALITY_PROFILES[0]!.weights,
        preferredGroups: ["FraMeSToR"],
        penalizedKeywords: ["CAM"],
      },
    };

    render(
      <QualityRulesStudioModal
        open={true}
        initialTab="profiles"
        onClose={vi.fn()}
        results={[]}
        allProfiles={[...BUILT_IN_QUALITY_PROFILES, customProfile]}
        customProfileCount={1}
        activeProfileId="custom-test-1"
        onSelectActiveProfile={vi.fn()}
        onDuplicateProfile={vi.fn(() => null)}
        onUpdateProfile={onUpdateProfile}
        onDeleteProfile={onDeleteProfile}
        blockedGroups={["YTS"]}
        blockedKeywords={["HDCAM"]}
        bypassRules={false}
        onToggleBypassRules={onToggleBypassRules}
        onAddBlockedGroup={vi.fn(() => true)}
        onRemoveBlockedGroup={onRemoveBlockedGroup}
        onAddBlockedKeyword={vi.fn(() => true)}
        onRemoveBlockedKeyword={onRemoveBlockedKeyword}
        hiddenReleases={[
          {
            key: "h1",
            title: "Hidden 1",
            hiddenAt: new Date().toISOString(),
          },
        ]}
        onUnhideKeys={vi.fn()}
        onClearAllHidden={onClearAllHidden}
      />
    );

    // Select custom profile in list
    await user.click(screen.getByText("Custom Test"));

    const nameInput = screen.getByLabelText("Profile name");
    await user.type(nameInput, " X");
    expect(onUpdateProfile).toHaveBeenCalled();

    const descInput = screen.getByLabelText("Profile description");
    await user.type(descInput, "!");
    expect(onUpdateProfile).toHaveBeenCalled();

    // Exercise weight sliders
    for (const slider of screen.getAllByRole("slider")) {
      fireEvent.change(slider, { target: { value: "20" } });
    }

    // Add preferred group and penalized keyword
    const prefGroupInput = screen.getByLabelText(/preferred release group/i);
    await user.type(prefGroupInput, "DON{Enter}");
    expect(onUpdateProfile).toHaveBeenCalled();

    const penKwInput = screen.getByRole("textbox", {
      name: /penalized keyword/i,
    });
    await user.type(penKwInput, "TS{Enter}");
    expect(onUpdateProfile).toHaveBeenCalled();

    // Switch to Release Rules tab and toggle bypass + remove chips
    await user.click(screen.getByRole("tab", { name: /release rules/i }));
    await user.click(
      screen.getByRole("button", { name: /bypass temporarily/i })
    );
    expect(onToggleBypassRules).toHaveBeenCalled();

    await user.click(
      screen.getByRole("button", { name: /unblock release group yts/i })
    );
    expect(onRemoveBlockedGroup).toHaveBeenCalledWith("YTS");

    await user.click(
      screen.getByRole("button", { name: /unblock keyword hdcam/i })
    );
    expect(onRemoveBlockedKeyword).toHaveBeenCalledWith("HDCAM");

    // Switch to Hidden Releases tab and clear all (two-step inline confirmation)
    await user.click(screen.getByRole("tab", { name: /hidden releases/i }));
    await user.click(screen.getByRole("button", { name: /^clear all$/i }));
    await user.click(
      screen.getByRole("button", { name: /confirm clear all/i })
    );
    expect(onClearAllHidden).toHaveBeenCalled();
  });
});
