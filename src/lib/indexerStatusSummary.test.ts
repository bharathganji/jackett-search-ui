import { describe, expect, it } from "vitest";

import { summarizeIndexerStatuses } from "./indexerStatusSummary";

describe("summarizeIndexerStatuses", () => {
  it("returns null when no statuses exist", () => {
    expect(summarizeIndexerStatuses({})).toBeNull();
  });

  it("aggregates pending, complete, empty, cancelled, and failed statuses", () => {
    const summary = summarizeIndexerStatuses({
      a: { indexerId: "a", status: "complete", resultCount: 5 },
      b: { indexerId: "b", status: "empty", resultCount: 0 },
      c: { indexerId: "c", status: "pending", resultCount: 0 },
      d: { indexerId: "d", status: "cancelled", resultCount: 0 },
      e: { indexerId: "e", status: "failed", resultCount: 0, error: "timeout" },
    });

    expect(summary).toEqual({
      total: 5,
      pending: 1,
      complete: 1,
      empty: 1,
      cancelled: 1,
      succeeded: 2,
      failed: [{ indexerId: "e", error: "timeout" }],
    });
  });
});
