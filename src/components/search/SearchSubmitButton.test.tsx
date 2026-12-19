import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SearchSubmitButton } from "./SearchSubmitButton";

describe("SearchSubmitButton", () => {
  it("renders Search, Browse Latest, and Cancel states", () => {
    const onCancel = vi.fn();
    const { rerender } = render(
      <SearchSubmitButton
        loading={false}
        isBrowseAction={false}
        onCancel={onCancel}
      />
    );
    expect(screen.getByRole("button", { name: /Search/i })).toBeInTheDocument();

    rerender(
      <SearchSubmitButton
        loading={false}
        isBrowseAction={true}
        onCancel={onCancel}
      />
    );
    expect(
      screen.getByRole("button", { name: /Browse Latest/i })
    ).toBeInTheDocument();

    rerender(
      <SearchSubmitButton
        loading={true}
        isBrowseAction={false}
        onCancel={onCancel}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /Cancel/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
