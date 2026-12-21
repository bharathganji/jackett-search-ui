import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { assessDiskCapacity } from "@/lib/diskCapacity";

import { DiskCapacityBanner } from "./DiskCapacityBanner";

const GIB = 1024 * 1024 * 1024;

describe("DiskCapacityBanner", () => {
  it("renders nothing when disk capacity is unknown", () => {
    const { container } = render(
      <DiskCapacityBanner assessment={assessDiskCapacity(10 * GIB, null)} />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders ok, tight, and insufficient banners with deficit text", () => {
    const { rerender } = render(
      <DiskCapacityBanner
        assessment={assessDiskCapacity(10 * GIB, 100 * GIB)}
      />
    );
    expect(screen.getByText(/Disk capacity/i)).toBeInTheDocument();

    rerender(
      <DiskCapacityBanner
        assessment={assessDiskCapacity(92 * GIB, 100 * GIB)}
      />
    );
    expect(screen.getByText(/Low disk headroom/i)).toBeInTheDocument();

    rerender(
      <DiskCapacityBanner assessment={assessDiskCapacity(60 * GIB, 40 * GIB)} />
    );
    expect(screen.getByText(/Insufficient disk space/i)).toBeInTheDocument();
    expect(screen.getByText(/short by/i)).toBeInTheDocument();
  });

  it("renders compact pills for bulk toolbars", () => {
    render(
      <DiskCapacityBanner
        assessment={assessDiskCapacity(60 * GIB, 40 * GIB)}
        compact
      />
    );
    expect(screen.getByText(/short by/i)).toBeInTheDocument();
  });
});
