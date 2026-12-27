import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { FormField } from "./form-field";
import { Input } from "./input";

describe("FormField", () => {
  it("pairs a persistent visible label with its control via htmlFor/id and focuses on label click", async () => {
    const user = userEvent.setup();
    render(
      <FormField label="Recipe name" density="compact">
        {({ id }) => <Input id={id} defaultValue="Ubuntu" />}
      </FormField>
    );

    const input = screen.getByLabelText("Recipe name");
    expect(input).toHaveValue("Ubuntu");
    expect(input.id).toBeTruthy();

    await user.click(screen.getByText("Recipe name"));
    expect(input).toHaveFocus();
  });

  it("wires hint and InlineFieldError through aria-describedby and supports explicit ids", () => {
    render(
      <FormField
        id="custom-path"
        label="Save path"
        hint="Absolute destination path"
        error="Path is required"
      >
        {({ id, describedBy, invalid }) => (
          <Input
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
          />
        )}
      </FormField>
    );

    const input = screen.getByLabelText("Save path");
    expect(input).toHaveAttribute("id", "custom-path");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute(
      "aria-describedby",
      "custom-path-hint custom-path-error"
    );
    expect(screen.getByText("Absolute destination path")).toHaveAttribute(
      "id",
      "custom-path-hint"
    );
    expect(screen.getByRole("status")).toHaveTextContent("Path is required");
  });
});
