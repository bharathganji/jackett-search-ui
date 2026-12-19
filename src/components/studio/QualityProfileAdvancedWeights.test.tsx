import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  BUILT_IN_QUALITY_PROFILES,
  type QualityProfileWeights,
  cloneQualityProfileWeights,
} from "@/lib/qualityProfiles";

import { QualityProfileAdvancedWeights } from "./QualityProfileAdvancedWeights";

describe("QualityProfileAdvancedWeights", () => {
  it("renders collapsed by default and allows editing audio, lower sources, tracker bonuses, and size bands", () => {
    let weights = cloneQualityProfileWeights(
      BUILT_IN_QUALITY_PROFILES[0]!.weights
    );
    const onUpdateSliderWeights = vi.fn(
      (mutator: (draft: QualityProfileWeights) => void) => {
        const next = cloneQualityProfileWeights(weights);
        mutator(next);
        weights = next;
      }
    );
    const onUpdateDiscreteWeights = vi.fn(
      (mutator: (draft: QualityProfileWeights) => void) => {
        const next = cloneQualityProfileWeights(weights);
        mutator(next);
        weights = next;
      }
    );

    const { rerender } = render(
      <QualityProfileAdvancedWeights
        weights={weights}
        isReadOnly={false}
        onUpdateSliderWeights={onUpdateSliderWeights}
        onUpdateDiscreteWeights={onUpdateDiscreteWeights}
      />
    );

    const summary = screen.getByText(/Advanced Weights/i);
    const details = summary.closest("details");
    expect(details).not.toHaveAttribute("open");

    fireEvent.click(summary);

    const atmosSlider = screen.getByLabelText(/Atmos weight/i);
    fireEvent.change(atmosSlider, { target: { value: "16" } });
    expect(weights.audio.Atmos).toBe(16);

    const camSlider = screen.getByLabelText(/CAM weight/i);
    fireEvent.change(camSlider, { target: { value: "-50" } });
    expect(weights.source.CAM).toBe(-50);

    const halfLeechSlider = screen.getByLabelText(/Half-leech weight/i);
    fireEvent.change(halfLeechSlider, { target: { value: "12" } });
    expect(weights.halfLeech).toBe(12);

    const initialCount = weights.sizeBands.length;
    fireEvent.click(screen.getByRole("button", { name: /Add size band/i }));
    expect(weights.sizeBands.length).toBe(initialCount + 1);

    rerender(
      <QualityProfileAdvancedWeights
        weights={weights}
        isReadOnly={false}
        onUpdateSliderWeights={onUpdateSliderWeights}
        onUpdateDiscreteWeights={onUpdateDiscreteWeights}
      />
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Remove size band 1/i })
    );
    expect(weights.sizeBands.length).toBe(initialCount);
  });
});
