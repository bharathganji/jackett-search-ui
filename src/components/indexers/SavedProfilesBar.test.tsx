import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SavedProfilesBar } from "./SavedProfilesBar";

describe("SavedProfilesBar", () => {
  it("renders profile chips, applies profiles, and supports inline save-profile form", async () => {
    const user = userEvent.setup();
    const onApplyProfile = vi.fn();
    const onStartSaveProfile = vi.fn();
    const onSaveProfileSubmit = vi.fn((e: React.FormEvent) =>
      e.preventDefault()
    );
    const onCancelSaveProfile = vi.fn();
    const profiles = [
      {
        id: "p1",
        name: "4K Movies",
        indexerIds: ["1337x"],
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    const { rerender } = render(
      <SavedProfilesBar
        profiles={profiles}
        selectedIndexerCount={2}
        canCreateProfile={true}
        savingProfile={false}
        newProfileName=""
        profileNotice={null}
        saveProfileBtnRef={{ current: null }}
        isProfileActive={(p) => p.id === "p1"}
        onApplyProfile={onApplyProfile}
        onStartSaveProfile={onStartSaveProfile}
        onNewProfileNameChange={vi.fn()}
        onSaveProfileSubmit={onSaveProfileSubmit}
        onCancelSaveProfile={onCancelSaveProfile}
      />
    );

    const profileBtn = screen.getByRole("button", { name: /4K Movies/i });
    expect(profileBtn).toHaveAttribute("aria-pressed", "true");
    await user.click(profileBtn);
    expect(onApplyProfile).toHaveBeenCalledWith(profiles[0]);

    await user.click(screen.getByRole("button", { name: /Save profile/i }));
    expect(onStartSaveProfile).toHaveBeenCalledTimes(1);

    rerender(
      <SavedProfilesBar
        profiles={profiles}
        selectedIndexerCount={2}
        canCreateProfile={true}
        savingProfile={true}
        newProfileName="TV Pack"
        profileNotice="Saved notice"
        saveProfileBtnRef={{ current: null }}
        isProfileActive={() => false}
        onApplyProfile={onApplyProfile}
        onStartSaveProfile={onStartSaveProfile}
        onNewProfileNameChange={vi.fn()}
        onSaveProfileSubmit={onSaveProfileSubmit}
        onCancelSaveProfile={onCancelSaveProfile}
      />
    );

    expect(screen.getByText("Saved notice")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Save$/i }));
    expect(onSaveProfileSubmit).toHaveBeenCalledTimes(1);
  });
});
