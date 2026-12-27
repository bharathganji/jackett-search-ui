import { describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  buildResultsCsv,
  buildResultsJson,
  sanitizeCsvCell,
} from "./structuredExport";

const sampleMagnet: JackettSearchResult = {
  Title: 'Movie "Special", 2024 1080p WEB-DL DDP5.1 x265-GRP',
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

const sampleTvEpisode: JackettSearchResult = {
  Title: "Severance.S02E05.1080p.WEB-DL.Atmos.x265-NTb",
  Link: "magnet:?xt=urn:btih:abcdef1234567890abcdef1234567890abcdef12",
  InfoHash: "abcdef1234567890abcdef1234567890abcdef12",
  Seeders: 100,
  Leechers: 10,
  Size: 3_221_225_472,
  IndexerId: "torrentleech",
  Year: 2025,
  Details: "https://example.com/tv-ep",
};

const sampleTvMultiEpisode: JackettSearchResult = {
  Title: "Andor.S01E01-E03.2160p.BluRay.TrueHD.HDR.x265-FLUX",
  Link: "magnet:?xt=urn:btih:fedcba0987654321fedcba0987654321fedcba09",
  InfoHash: "fedcba0987654321fedcba0987654321fedcba09",
  Seeders: 55,
  Leechers: 4,
  Size: 8_589_934_592,
  IndexerId: "torrentleech",
  Year: 2022,
  Details: "https://example.com/tv-multi",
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

describe("structuredExport", () => {
  it("neutralizes formula prefixes and escapes RFC 4180 characters", () => {
    expect(sanitizeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvCell("+1+2")).toBe("'+1+2");
    expect(sanitizeCsvCell("-10")).toBe("'-10");
    expect(sanitizeCsvCell("@mention")).toBe("'@mention");
    expect(sanitizeCsvCell('a, "b"\nc')).toBe('"a, ""b""\nc"');
    expect(sanitizeCsvCell(null)).toBe("");
  });

  it("exports CSV including non-magnet items, neutralized formula cells, and audio/season/episode columns", () => {
    const csv = buildResultsCsv([
      sampleMagnet,
      sampleTvEpisode,
      sampleTvMultiEpisode,
      sampleNonMagnet,
    ]);
    const lines = csv.trim().split("\r\n");
    expect(lines).toHaveLength(5);
    expect(lines[0]).toContain(
      "Title,Indexer,Size,SizeBytes,Seeders,Leechers,PublishDate,Quality,Codec,Source,HDR,Audio,Season,Episode,ReleaseGroup"
    );
    expect(lines[1]).toContain(
      '"Movie ""Special"", 2024 1080p WEB-DL DDP5.1 x265-GRP"'
    );
    expect(lines[1]).toContain(",1080p,HEVC,WEB-DL,,DDP,,,GRP,");
    expect(lines[2]).toContain(",1080p,HEVC,WEB-DL,,Atmos,2,5,NTb,");
    expect(lines[3]).toContain(",2160p,HEVC,BluRay,HDR,TrueHD,1,1-3,FLUX,");
    expect(lines[4]).toContain("'=CMD('calc')");
    expect(lines[4]).toContain("https://jackett.local/dl/tracker/abc.torrent");
  });

  it("exports structured JSON including non-magnet items and parsed audio/season/episode metadata", () => {
    const parsed = JSON.parse(
      buildResultsJson([
        sampleMagnet,
        sampleTvEpisode,
        sampleTvMultiEpisode,
        sampleNonMagnet,
      ])
    ) as Array<Record<string, unknown>>;
    expect(parsed).toHaveLength(4);
    expect(parsed[0]).toMatchObject({
      indexer: "1337x",
      quality: "1080p",
      audio: "DDP",
      season: null,
      episode: null,
      freeleech: true,
      genres: ["Sci-Fi"],
      tags: ["remastered"],
    });
    expect(parsed[1]).toMatchObject({
      indexer: "torrentleech",
      quality: "1080p",
      audio: "Atmos",
      season: 2,
      episode: 5,
    });
    expect(parsed[2]).toMatchObject({
      indexer: "torrentleech",
      quality: "2160p",
      audio: "TrueHD",
      season: 1,
      episode: "1-3",
    });
    expect(parsed[3]).toMatchObject({
      indexer: "private-tracker",
      audio: null,
      season: null,
      episode: null,
      magnetUri: null,
      downloadLink: "https://jackett.local/dl/tracker/abc.torrent",
    });
  });
});
