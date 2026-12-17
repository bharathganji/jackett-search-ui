import { describe, expect, it } from "vitest";

import { cn, getSafeUrl } from "./utils";

describe("cn", () => {
  it("merges conditional classes and resolves Tailwind conflicts", () => {
    const isHidden = false;
    expect(cn("px-2 py-1", "px-4", isHidden && "hidden", "text-sm")).toBe(
      "py-1 px-4 text-sm"
    );
  });
});

describe("getSafeUrl", () => {
  it("allows http and https URLs", () => {
    expect(getSafeUrl("https://example.com/details/1")).toBe(
      "https://example.com/details/1"
    );
    expect(getSafeUrl("http://tracker.local/item")).toBe(
      "http://tracker.local/item"
    );
  });

  it("blocks dangerous protocols and empty inputs", () => {
    expect(getSafeUrl(null)).toBe("#");
    expect(getSafeUrl(undefined)).toBe("#");
    expect(getSafeUrl("")).toBe("#");
    expect(getSafeUrl("javascript:alert(1)")).toBe("#");
    expect(getSafeUrl("data:text/html,<script>alert(1)</script>")).toBe("#");
    expect(getSafeUrl("vbscript:msgbox(1)")).toBe("#");
  });
});
