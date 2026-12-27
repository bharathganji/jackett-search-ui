import { describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  buildResultsCsv,
  buildResultsJson,
  sanitizeCsvCell,
} from "./structuredExport";

const sampleMagnet: JackettSearchResult = {
  Title: 'Movie "Special", 2024 1080p WEB-DL x265-GRP',
  Link: "magnet:?xt=urn:btih:1234567890abcdef1234567890abcdef12345678",
  InfoHash: "1234567890abcdef1234567890abcdef12345678",
  Seeders: 42,
  Leechers: 5,
  Size: 2_147_483_648,
  IndexerId: "1337x",
  Year: 2024,
  Details: "https://example.com/1",
  DownloadVolumeFactor: 0,
  Genres: ["Sci-Fi"],
  Tags: ["remastered"],
};

const sampleNonMagnet: JackettSearchResult = {
  Title: "=CMD('calc')",
  Link: "https://jackett.local/dl/tracker/abc.torrent",
  DownloadLink: "https://jackett.local/dl/tracker/abc.torrent",
  InfoHash: null,
  Seeders: 12,
  Leechers: 2,
  Size: 1_073_741_824,
  IndexerId: "private-tracker",
  Year: 2024,
  Details: "https://example.com/2",
};

const sampleTvEpisode: JackettSearchResult = {
  Title: "Severance.S02E05.2160p.WEB-DL.DDP5.1.Atmos.DV.HEVC-NTb",
  Link: "magnet:?xt=urn:btih:abcdef1234567890abcdef1234567890abcdef12",
  InfoHash: "abcdef1234567890abcdef1234567890abcdef12",
  Seeders: 88,
  Leechers: 4,
  Size: 4_294_967_296,
  IndexerId: "torrentleech",
  Year: 2025,
  Details: "https://example.com/3",
};

describe("structuredExport", () => {
  it("neutralizes formula prefixes and escapes RFC 4180 characters", () => {
    expect(sanitizeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvCell("+1+2")).toBe("'+1+2");
    expect(sanitizeCsvCell("-10")).toBe("'-10");
    expect(sanitizeCsvCell("@mention")).toBe("'@mention");
    expect(sanitizeCsvCell('a, "b"\nc')).toBe('"a, ""b""\nc"');
    expect(sanitizeCsvCell(null)).toBe("");
  });

  it("exports CSV including non-magnet items, audio, season/episode, and neutralized formula cells", () => {
    const csv = buildResultsCsv([
      sampleMagnet,
      sampleNonMagnet,
      sampleTvEpisode,
    ]);
    const lines = csv.trim().split("\r\n");
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain("Title,Indexer,Size,SizeBytes,Seeders");
    expect(lines[0]).toContain("HDR,Audio,Season,Episode,ReleaseGroup");
    expect(lines[1]).toContain(
      '"Movie ""Special"", 2024 1080p WEB-DL x265-GRP"'
    );
    expect(lines[2]).toContain("'=CMD('calc')");
    expect(lines[2]).toContain("https://jackett.local/dl/tracker/abc.torrent");
    expect(lines[3]).toContain(",Atmos,2,5,NTb,");
  });

  it("exports structured JSON including non-magnet items and parsed audio/season/episode metadata", () => {
    const parsed = JSON.parse(
      buildResultsJson([sampleMagnet, sampleNonMagnet, sampleTvEpisode])
    ) as Array<Record<string, unknown>>;
    expect(parsed).toHaveLength(3);
    expect(parsed[0]).toMatchObject({
      indexer: "1337x",
      quality: "1080p",
      audio: null,
      season: null,
      episode: null,
      freeleech: true,
      genres: ["Sci-Fi"],
      tags: ["remastered"],
    });
    expect(parsed[1]).toMatchObject({
      indexer: "private-tracker",
      magnetUri: null,
      downloadLink: "https://jackett.local/dl/tracker/abc.torrent",
    });
    expect(parsed[2]).toMatchObject({
      indexer: "torrentleech",
      quality: "2160p",
      audio: "Atmos",
      season: 2,
      episode: "5",
      releaseGroup: "NTb",
    });
  });
});
