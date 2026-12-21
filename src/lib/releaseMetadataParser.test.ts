import { describe, expect, it } from "vitest";

import {
  extractEpisodeInfo,
  extractLanguagesAndEditions,
} from "./releaseMetadataParser";

describe("releaseMetadataParser", () => {
  it("extracts single episodes and multi-episode ranges", () => {
    expect(extractEpisodeInfo("Severance.S01E04.1080p.WEB-DL")).toEqual({
      episodeNumbers: [4],
      episodeStart: 4,
      episodeEnd: 4,
      seasonFromEpisode: 1,
    });

    expect(extractEpisodeInfo("Show.S02E01-E03.2160p")).toEqual({
      episodeNumbers: [1, 2, 3],
      episodeStart: 1,
      episodeEnd: 3,
      seasonFromEpisode: 2,
    });

    expect(extractEpisodeInfo("Show.S01E01E02.1080p")).toEqual({
      episodeNumbers: [1, 2],
      episodeStart: 1,
      episodeEnd: 2,
      seasonFromEpisode: 1,
    });

    expect(extractEpisodeInfo("Show.1x04.720p.HDTV")).toEqual({
      episodeNumbers: [4],
      episodeStart: 4,
      episodeEnd: 4,
      seasonFromEpisode: 1,
    });

    expect(extractEpisodeInfo("Anime.Ep.05.1080p")).toEqual({
      episodeNumbers: [5],
      episodeStart: 5,
      episodeEnd: 5,
      seasonFromEpisode: null,
    });
  });

  it("extracts languages, audio flags, and editions without false positives", () => {
    expect(
      extractLanguagesAndEditions(
        "Spirited.Away.2001.1080p.BluRay.DUAL.AUDIO.Japanese.English.Remastered.IMAX"
      )
    ).toEqual({
      languages: ["English", "Japanese"],
      audioFlags: ["DUAL"],
      editions: ["Remastered", "IMAX"],
    });

    expect(
      extractLanguagesAndEditions(
        "Movie.2023.PROPER.REPACK.Extended.Director's.Cut.MULTI.FRENCH.VOSTFR"
      )
    ).toEqual({
      languages: ["French"],
      audioFlags: ["MULTI", "SUB"],
      editions: ["PROPER", "REPACK", "Extended", "Director's Cut"],
    });

    expect(
      extractLanguagesAndEditions("DC.League.of.Super-Pets.2022.1080p.WEB-DL")
    ).toEqual({
      languages: [],
      audioFlags: [],
      editions: [],
    });
  });
});
