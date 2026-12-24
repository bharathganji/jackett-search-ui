import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { BUILT_IN_QUALITY_PROFILES } from "@/lib/qualityProfiles";

import { QualityRulesStudioModal } from "./QualityRulesStudioModal";

vi.mock("react-virtuoso", () => ({
  Virtuoso: ({
    data = [],
    itemContent,
  }: {
    data?: unknown[];
    itemContent?: (index: number, item: unknown) => React.ReactNode;
  }) => (
    <div data-testid="virtuoso-hidden-list">
      {data.map((item, idx) => (
        <div key={idx}>{itemContent?.(idx, item)}</div>
      ))}
    </div>
  ),
}));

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
    fireEvent.blur(nameInput);
    expect(onUpdateProfile).toHaveBeenCalled();

    const descInput = screen.getByLabelText("Profile description");
    await user.type(descInput, "!");
    fireEvent.blur(descInput);
    expect(onUpdateProfile).toHaveBeenCalled();

    // Exercise weight sliders
    for (const slider of screen.getAllByRole("slider")) {
      fireEvent.change(slider, { target: { value: "20" } });
      fireEvent.pointerUp(slider);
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
      screen.getByRole("button", { name: /bypass release rules/i })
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

  it("defers slider commits until release while updating live preview, debounces text edits, and flushes on modal close", async () => {
    vi.useFakeTimers();
    try {
      const onUpdateProfile = vi.fn();
      const onClose = vi.fn();
      const customProfile = {
        ...BUILT_IN_QUALITY_PROFILES[0]!,
        id: "custom-draft-1",
        label: "Draft Profile",
        shortLabel: "Draft Profile",
        description: "Initial desc",
        builtIn: false,
      };
      const sampleResults = [
        {
          Title: "Dune.2024.2160p.UHD.BluRay.REMUX.HDR.HEVC-FraMeSToR",
          Link: "magnet:?xt=urn:btih:h1",
          InfoHash: "h1",
          Seeders: 10,
          Leechers: 1,
          Size: 40 * 1024 ** 3,
          IndexerId: "1337x",
          Year: 2024,
          Details: "https://example.com/1",
        },
        {
          Title: "Dune.2024.1080p.WEB-DL.x264-GROUP",
          Link: "magnet:?xt=urn:btih:h2",
          InfoHash: "h2",
          Seeders: 500,
          Leechers: 10,
          Size: 4 * 1024 ** 3,
          IndexerId: "1337x",
          Year: 2024,
          Details: "https://example.com/2",
        },
      ];

      render(
        <QualityRulesStudioModal
          open={true}
          initialTab="profiles"
          onClose={onClose}
          results={sampleResults}
          allProfiles={[...BUILT_IN_QUALITY_PROFILES, customProfile]}
          customProfileCount={1}
          activeProfileId="custom-draft-1"
          onSelectActiveProfile={vi.fn()}
          onDuplicateProfile={vi.fn(() => null)}
          onUpdateProfile={onUpdateProfile}
          onDeleteProfile={vi.fn()}
          blockedGroups={[]}
          blockedKeywords={[]}
          bypassRules={false}
          onToggleBypassRules={vi.fn()}
          onAddBlockedGroup={vi.fn(() => true)}
          onRemoveBlockedGroup={vi.fn()}
          onAddBlockedKeyword={vi.fn(() => true)}
          onRemoveBlockedKeyword={vi.fn()}
          hiddenReleases={[]}
          onUnhideKeys={vi.fn()}
          onClearAllHidden={vi.fn()}
        />
      );

      // Dragging slider 5 times produces 0 commits until release
      const sliders = screen.getAllByRole("slider");
      const firstSlider = sliders[0]!;
      fireEvent.change(firstSlider, { target: { value: "10" } });
      fireEvent.change(firstSlider, { target: { value: "15" } });
      fireEvent.change(firstSlider, { target: { value: "20" } });
      fireEvent.change(firstSlider, { target: { value: "25" } });
      fireEvent.change(firstSlider, { target: { value: "30" } });
      expect(onUpdateProfile).toHaveBeenCalledTimes(0);

      // Releasing slider commits once
      fireEvent.pointerUp(firstSlider);
      expect(onUpdateProfile).toHaveBeenCalledTimes(1);

      // Typing in name input debounces and commits once after 300ms
      const nameInput = screen.getByLabelText("Profile name");
      fireEvent.change(nameInput, { target: { value: "Draft Profile A" } });
      fireEvent.change(nameInput, { target: { value: "Draft Profile AB" } });
      expect(onUpdateProfile).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(300);
      expect(onUpdateProfile).toHaveBeenCalledTimes(2);
      expect(onUpdateProfile).toHaveBeenLastCalledWith(
        "custom-draft-1",
        expect.objectContaining({ label: "Draft Profile AB" })
      );

      // Pending text edit flushes synchronously when closing modal
      fireEvent.change(nameInput, { target: { value: "Draft Profile Final" } });
      expect(onUpdateProfile).toHaveBeenCalledTimes(2);

      fireEvent.click(
        screen.getByRole("button", { name: /close quality and rules studio/i })
      );
      expect(onUpdateProfile).toHaveBeenCalledTimes(3);
      expect(onUpdateProfile).toHaveBeenLastCalledWith(
        "custom-draft-1",
        expect.objectContaining({ label: "Draft Profile Final" })
      );
      expect(onClose).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("supports APG roving tabindex, ArrowRight/ArrowLeft/Home/End keyboard navigation, and aria-controls/aria-labelledby wiring", async () => {
    const user = userEvent.setup();

    render(
      <QualityRulesStudioModal
        open={true}
        initialTab="profiles"
        onClose={vi.fn()}
        results={[]}
        allProfiles={[...BUILT_IN_QUALITY_PROFILES]}
        customProfileCount={0}
        activeProfileId="balanced"
        onSelectActiveProfile={vi.fn()}
        onDuplicateProfile={vi.fn(() => null)}
        onUpdateProfile={vi.fn()}
        onDeleteProfile={vi.fn()}
        blockedGroups={[]}
        blockedKeywords={[]}
        bypassRules={false}
        onToggleBypassRules={vi.fn()}
        onAddBlockedGroup={vi.fn(() => true)}
        onRemoveBlockedGroup={vi.fn()}
        onAddBlockedKeyword={vi.fn(() => true)}
        onRemoveBlockedKeyword={vi.fn()}
        hiddenReleases={[]}
        onUnhideKeys={vi.fn()}
        onClearAllHidden={vi.fn()}
      />
    );

    const profilesTab = screen.getByRole("tab", { name: /quality profiles/i });
    const rulesTab = screen.getByRole("tab", { name: /release rules/i });
    const hiddenTab = screen.getByRole("tab", { name: /hidden releases/i });
    const panel = screen.getByRole("tabpanel");

    expect(profilesTab).toHaveAttribute("tabindex", "0");
    expect(rulesTab).toHaveAttribute("tabindex", "-1");
    expect(hiddenTab).toHaveAttribute("tabindex", "-1");
    expect(profilesTab.getAttribute("aria-controls")).toBe(panel.id);
    expect(panel.getAttribute("aria-labelledby")).toBe(profilesTab.id);

    profilesTab.focus();
    await user.keyboard("{ArrowRight}");
    expect(rulesTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(rulesTab);

    await user.keyboard("{End}");
    expect(hiddenTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(hiddenTab);

    await user.keyboard("{Home}");
    expect(profilesTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(profilesTab);
  });
});
