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

  it("updates upload cap, size band min/max GB, strict > min checkbox, and clamped weight", () => {
    let weights = cloneQualityProfileWeights(
      BUILT_IN_QUALITY_PROFILES[0]!.weights
    );
    weights.sizeBands = [{ minGb: 2, maxGb: 10, weight: 8 }];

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

    fireEvent.click(screen.getByText(/Advanced Weights/i));

    const uploadCapSlider = screen.getByLabelText(/Upload cap weight/i);
    fireEvent.change(uploadCapSlider, { target: { value: "25" } });
    expect(weights.uploadMultiplierCap).toBe(25);

    const minGbInput = screen.getByLabelText(/Size band 1 min GB/i);
    fireEvent.change(minGbInput, { target: { value: "4.5" } });
    expect(weights.sizeBands[0]?.minGb).toBe(4.5);

    // Clearing min GB deletes optional minGb
    fireEvent.change(minGbInput, { target: { value: "" } });
    expect(weights.sizeBands[0]?.minGb).toBeUndefined();

    // Negative values also clear optional maxGb
    const maxGbInput = screen.getByLabelText(/Size band 1 max GB/i);
    fireEvent.change(maxGbInput, { target: { value: "20" } });
    expect(weights.sizeBands[0]?.maxGb).toBe(20);
    fireEvent.change(maxGbInput, { target: { value: "-3" } });
    expect(weights.sizeBands[0]?.maxGb).toBeUndefined();

    const strictCheckbox = screen.getByLabelText(/Strict > min/i);
    fireEvent.click(strictCheckbox);
    expect(weights.sizeBands[0]?.minExclusive).toBe(true);

    rerender(
      <QualityProfileAdvancedWeights
        weights={weights}
        isReadOnly={false}
        onUpdateSliderWeights={onUpdateSliderWeights}
        onUpdateDiscreteWeights={onUpdateDiscreteWeights}
      />
    );
    fireEvent.click(screen.getByLabelText(/Strict > min/i));
    expect(weights.sizeBands[0]?.minExclusive).toBeUndefined();

    const weightInput = screen.getByLabelText(/Size band 1 weight/i);
    fireEvent.change(weightInput, { target: { value: "150" } });
    expect(weights.sizeBands[0]?.weight).toBe(100);

    fireEvent.change(weightInput, { target: { value: "-150" } });
    expect(weights.sizeBands[0]?.weight).toBe(-100);
  });

  it("renders empty state and enforces read-only mode", () => {
    const weights = cloneQualityProfileWeights(
      BUILT_IN_QUALITY_PROFILES[0]!.weights
    );
    weights.sizeBands = [];

    render(
      <QualityProfileAdvancedWeights
        weights={weights}
        isReadOnly={true}
        onUpdateSliderWeights={vi.fn()}
        onUpdateDiscreteWeights={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText(/Advanced Weights/i));
    expect(
      screen.getByText(/No size band rules configured/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Add size band/i })
    ).not.toBeInTheDocument();
  });
});
