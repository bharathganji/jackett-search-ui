import { describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  extractAudioBookMetadata,
  isAudioResult,
  isBookResult,
} from "./audioBookParser";

function makeResult(
  Title: string,
  Category: number[] = []
): JackettSearchResult {
  return {
    Title,
    Link: "magnet:?xt=urn:btih:1234567890abcdef1234567890abcdef12345678",
    InfoHash: "1234567890abcdef1234567890abcdef12345678",
    Seeders: 10,
    Leechers: 1,
    Size: 1024,
    IndexerId: "test",
    Year: null,
    Details: "https://example.com/details",
    Category,
  };
}

describe("audioBookParser", () => {
  describe("extractAudioBookMetadata", () => {
    it("detects lossless music formats and media", () => {
      expect(
        extractAudioBookMetadata("Pink Floyd - Dark Side [FLAC] [WEB]")
      ).toEqual({
        musicFormat: "FLAC",
        musicMedia: "WEB",
        bookFormat: null,
      });

      expect(
        extractAudioBookMetadata(
          "Miles Davis - Kind of Blue (Vinyl 24-96 FLAC)"
        )
      ).toEqual({
        musicFormat: "24-bit FLAC",
        musicMedia: "Vinyl",
        bookFormat: null,
      });
    });

    it("detects MP3 320, V0, AAC, ALAC, and CD", () => {
      expect(
        extractAudioBookMetadata("Artist - Album (2024) [MP3 320] [CD-Rip]")
      ).toMatchObject({
        musicFormat: "MP3 320",
        musicMedia: "CD",
      });

      expect(
        extractAudioBookMetadata("Artist - Album [V0] [SACD]")
      ).toMatchObject({
        musicFormat: "V0",
        musicMedia: "SACD",
      });

      expect(extractAudioBookMetadata("Album [ALAC] [WEB]")).toMatchObject({
        musicFormat: "ALAC",
        musicMedia: "WEB",
      });

      expect(extractAudioBookMetadata("Album [AAC 256]")).toMatchObject({
        musicFormat: "AAC",
      });
    });

    it("detects book and audiobook formats", () => {
      expect(
        extractAudioBookMetadata("Frank Herbert - Dune (1965) [EPUB]")
      ).toMatchObject({ bookFormat: "EPUB" });
      expect(
        extractAudioBookMetadata("Dune Unabridged [M4B] Audiobook")
      ).toMatchObject({ bookFormat: "M4B" });
      expect(
        extractAudioBookMetadata("Clean Code (2008) retail.pdf")
      ).toMatchObject({ bookFormat: "PDF" });
      expect(extractAudioBookMetadata("Book Title [AZW3]")).toMatchObject({
        bookFormat: "AZW3",
      });
      expect(extractAudioBookMetadata("Comic Issue 01 [CBZ]")).toMatchObject({
        bookFormat: "CBZ",
      });
      expect(extractAudioBookMetadata("Comic Issue 02 [CBR]")).toMatchObject({
        bookFormat: "CBR",
      });
      expect(extractAudioBookMetadata("Kindle Edition [MOBI]")).toMatchObject({
        bookFormat: "MOBI",
      });
    });
  });

  describe("isAudioResult / isBookResult", () => {
    it("identifies audio results via Torznab 3000-3999 categories or audio tokens without video signals", () => {
      expect(
        isAudioResult(makeResult("Pink Floyd - Animals (1977) [FLAC]", [3040]))
      ).toBe(true);

      expect(
        isAudioResult(makeResult("Pink Floyd - Animals [FLAC] [WEB]", []))
      ).toBe(true);
    });

    it("does NOT misclassify video releases with FLAC audio tracks as music", () => {
      expect(
        isAudioResult(
          makeResult("Dune.2021.1080p.BluRay.x264.FLAC-GROUP", [2040])
        )
      ).toBe(false);

      expect(
        isAudioResult(makeResult("Anime.S01E01.1080p.WEB-DL.FLAC.x265", []))
      ).toBe(false);
    });

    it("identifies book results via Torznab 7000-7999 categories or book format tokens", () => {
      expect(
        isBookResult(makeResult("Dune by Frank Herbert [EPUB]", [7020]))
      ).toBe(true);

      expect(isBookResult(makeResult("Dune Audiobook [M4B]", []))).toBe(true);

      expect(
        isBookResult(makeResult("Dune.2021.2160p.WEB-DL.x265", [2045]))
      ).toBe(false);
    });
  });
});
