import { describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  getParsedRelease,
  isVideoLikeResult,
  parseReleaseTitle,
} from "./releaseParser";

describe("releaseParser", () => {
  it("parses resolution, source, HDR/DV, codec, audio, SxxExx, and release group", () => {
    const parsed = parseReleaseTitle(
      "Severance.S02E01.2160p.WEB-DL.DV.HDR10+.HEVC.DDP5.1.Atmos-NTb.mkv"
    );

    expect(parsed.seasonEpisode).toBe("S02E01");
    expect(parsed.resolution).toBe("2160p");
    expect(parsed.source).toBe("WEB-DL");
    expect(parsed.hdr).toEqual(["DV", "HDR10+"]);
    expect(parsed.videoCodec).toBe("HEVC");
    expect(parsed.audio).toBe("Atmos");
    expect(parsed.releaseGroup).toBe("NTb");
    expect(parsed.badges.length).toBeLessThanOrEqual(5);
    expect(parsed.badges).toEqual(["S02E01", "2160p", "WEB-DL", "DV", "HEVC"]);
  });

  it("extracts BluRay REMUX and DTS-HD MA and ignores non-group suffixes", () => {
    const remux = parseReleaseTitle(
      "Blade.Runner.2049.2017.2160p.UHD.BluRay.REMUX.HDR.x265.DTS-HD.MA.7.1-FGT"
    );
    expect(remux.resolution).toBe("2160p");
    expect(remux.source).toBe("REMUX");
    expect(remux.videoCodec).toBe("HEVC");
    expect(remux.hdr).toEqual(["HDR"]);
    expect(remux.audio).toBe("DTS-HD MA");
    expect(remux.releaseGroup).toBe("FGT");

    const noGroup = parseReleaseTitle("Ubuntu 24.04 LTS x264-x264");
    expect(noGroup.releaseGroup).toBeNull();
  });

  it("returns empty parsed metadata for empty titles", () => {
    const empty = parseReleaseTitle("");
    expect(empty.resolution).toBeNull();
    expect(empty.source).toBeNull();
    expect(empty.videoCodec).toBeNull();
    expect(empty.hdr).toEqual([]);
    expect(empty.badges).toEqual([]);
  });

  it("memoizes parsed results per object identity via WeakMap", () => {
    const result: JackettSearchResult = {
      Title: "The.Matrix.1999.1080p.BluRay.x264-GROUP",
      IndexerId: "1337x",
      Size: 8_000_000_000,
      Seeders: 100,
      Leechers: 5,
      InfoHash: null,
      Year: 1999,
      Link: "",
      Details: "",
    };

    const first = getParsedRelease(result);
    const second = getParsedRelease(result);
    expect(first).toBe(second);
  });

  it("distinguishes video-like results from books/music/software", () => {
    const movie: JackettSearchResult = {
      Title: "Inception 2010",
      IndexerId: "yts",
      Size: 2_000_000_000,
      Seeders: 50,
      Leechers: 2,
      InfoHash: null,
      Year: 2010,
      Link: "",
      Details: "",
      Category: [2040],
      CategoryDesc: "Movies/HD",
    };

    const ebook: JackettSearchResult = {
      Title: "Designing Data-Intensive Applications (EPUB)",
      IndexerId: "mam",
      Size: 15_000_000,
      Seeders: 20,
      Leechers: 1,
      InfoHash: null,
      Year: 2017,
      Link: "",
      Details: "",
      Category: [7020],
      CategoryDesc: "Books/EBook",
    };

    const audio: JackettSearchResult = {
      Title: "Pink Floyd - Dark Side of the Moon [FLAC]",
      IndexerId: "red",
      Size: 400_000_000,
      Seeders: 80,
      Leechers: 3,
      InfoHash: null,
      Year: 1973,
      Link: "",
      Details: "",
      Category: [3040],
      CategoryDesc: "Audio/Lossless",
    };

    expect(isVideoLikeResult(movie)).toBe(true);
    expect(isVideoLikeResult(ebook)).toBe(false);
    expect(isVideoLikeResult(audio)).toBe(false);
  });

  it("parses TV season packs, episodes, 480p, AV1, DVDRip, CAM, and DDP audio", () => {
    const pack = parseReleaseTitle(
      "The.Wire.S01.Complete.1080p.BluRay.AV1.DDP5.1-NTb"
    );
    expect(pack.seasonNumber).toBe(1);
    expect(pack.isEpisode).toBe(false);
    expect(pack.isSeasonPack).toBe(true);
    expect(pack.videoCodec).toBe("AV1");
    expect(pack.audio).toBe("DDP");
    expect(pack.releaseGroup).toBe("NTb");

    const dvd = parseReleaseTitle("Classic.Film.1995.480p.DVDRip.x264-OLD");
    expect(dvd.resolution).toBe("480p");
    expect(dvd.source).toBe("DVDRip");

    const cam = parseReleaseTitle("New.Movie.2025.HDCAM.x264-CAMGRP");
    expect(cam.source).toBe("CAM");
  });
});
