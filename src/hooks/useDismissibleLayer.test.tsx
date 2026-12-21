import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { getDismissibleLayerCount } from "@/lib/dismissibleLayerStack";

import { useDismissibleLayer } from "./useDismissibleLayer";

function TestLayer({
  active,
  onDismiss,
}: {
  active: boolean;
  onDismiss: () => void;
}) {
  useDismissibleLayer(active, onDismiss);
  return null;
}

describe("useDismissibleLayer", () => {
  it("registers only while active and unregisters on deactivate/unmount", () => {
    const onDismiss = vi.fn();
    const { rerender, unmount } = render(
      <TestLayer active={false} onDismiss={onDismiss} />
    );
    expect(getDismissibleLayerCount()).toBe(0);

    rerender(<TestLayer active={true} onDismiss={onDismiss} />);
    expect(getDismissibleLayerCount()).toBe(1);

    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", cancelable: true })
    );
    expect(onDismiss).toHaveBeenCalledTimes(1);

    rerender(<TestLayer active={false} onDismiss={onDismiss} />);
    expect(getDismissibleLayerCount()).toBe(0);

    rerender(<TestLayer active={true} onDismiss={onDismiss} />);
    expect(getDismissibleLayerCount()).toBe(1);
    unmount();
    expect(getDismissibleLayerCount()).toBe(0);
  });

  it("dismisses only the innermost mounted layer on Escape", () => {
    const outerDismiss = vi.fn();
    const innerDismiss = vi.fn();

    const { rerender } = render(
      <>
        <TestLayer active={true} onDismiss={outerDismiss} />
        <TestLayer active={true} onDismiss={innerDismiss} />
      </>
    );

    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", cancelable: true })
    );
    expect(innerDismiss).toHaveBeenCalledTimes(1);
    expect(outerDismiss).not.toHaveBeenCalled();

    rerender(
      <>
        <TestLayer active={true} onDismiss={outerDismiss} />
        <TestLayer active={false} onDismiss={innerDismiss} />
      </>
    );

    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", cancelable: true })
    );
    expect(outerDismiss).toHaveBeenCalledTimes(1);
  });
});
