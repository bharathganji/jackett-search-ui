import { describe, expect, it } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";

import {
  toggleBadgeInFacets,
  toggleExclusionTerm,
  toggleReleaseGroupInFacets,
} from "./badgeFilterActions";

describe("badgeFilterActions", () => {
  it("toggles quality, codec, source, HDR, audio, and season badges in facets", () => {
    const q1 = toggleBadgeInFacets(DEFAULT_FACET_FILTERS, "2160p");
    expect(q1?.qualities).toEqual(["2160p"]);
    expect(toggleBadgeInFacets(q1!, "2160p")?.qualities).toEqual([]);

    const c1 = toggleBadgeInFacets(DEFAULT_FACET_FILTERS, "HEVC");
    expect(c1?.codecs).toEqual(["HEVC"]);

    const remux = toggleBadgeInFacets(DEFAULT_FACET_FILTERS, "REMUX");
    expect(remux?.codecs).toEqual(["REMUX"]);

    const s1 = toggleBadgeInFacets(DEFAULT_FACET_FILTERS, "BluRay");
    expect(s1?.sources).toEqual(["BluRay"]);

    const h1 = toggleBadgeInFacets(DEFAULT_FACET_FILTERS, "DV");
    expect(h1?.hdr).toEqual(["DV"]);

    const a1 = toggleBadgeInFacets(DEFAULT_FACET_FILTERS, "Atmos");
    expect(a1?.audio).toEqual(["Atmos"]);

    const tv1 = toggleBadgeInFacets(DEFAULT_FACET_FILTERS, "S02E05");
    expect(tv1?.seasons).toEqual([2]);
  });

  it("toggles release groups case-insensitively", () => {
    const added = toggleReleaseGroupInFacets(DEFAULT_FACET_FILTERS, "NTb");
    expect(added.releaseGroups).toEqual(["NTb"]);
    const removed = toggleReleaseGroupInFacets(added, "ntb");
    expect(removed.releaseGroups).toEqual([]);
  });

  it("appends and removes -term exclusions without duplicating", () => {
    expect(toggleExclusionTerm("1080p", "CAM")).toBe("1080p -CAM");
    expect(toggleExclusionTerm("1080p -cam", "CAM")).toBe("1080p");
    expect(toggleExclusionTerm("", "DTS-HD MA")).toBe("-DTS-HDMA");
  });
});
