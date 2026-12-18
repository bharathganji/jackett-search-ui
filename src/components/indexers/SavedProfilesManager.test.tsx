import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SavedProfilesManager } from "./SavedProfilesManager";

describe("SavedProfilesManager", () => {
  it("applies, renames, and deletes saved indexer profiles", async () => {
    const user = userEvent.setup();
    const onApplyProfile = vi.fn();
    const onRenameProfile = vi.fn().mockReturnValue(true);
    const onDeleteProfile = vi.fn();
    const profiles = [
      {
        id: "p1",
        name: "Movies",
        indexerIds: ["yts", "1337x"],
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: "p2",
        name: "TV",
        indexerIds: ["eztv"],
        createdAt: 1,
        updatedAt: 1,
      },
    ];

    render(
      <SavedProfilesManager
        profiles={profiles}
        filterInputRef={{ current: null }}
        onApplyProfile={onApplyProfile}
        onRenameProfile={onRenameProfile}
        onDeleteProfile={onDeleteProfile}
      />
    );

    await user.click(screen.getByRole("button", { name: /^Movies/i }));
    expect(onApplyProfile).toHaveBeenCalledWith(profiles[0]);

    await user.click(
      screen.getByRole("button", { name: /Rename profile Movies/i })
    );
    const input = screen.getByLabelText(/Rename profile Movies/i);
    await user.clear(input);
    await user.type(input, "Cinema{Enter}");
    expect(onRenameProfile).toHaveBeenCalledWith("p1", "Cinema");

    await user.click(
      screen.getByRole("button", { name: /Delete profile TV/i })
    );
    expect(onDeleteProfile).toHaveBeenCalledWith("p2");
  });
});
