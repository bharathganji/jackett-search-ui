import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { clearTorrentInspectCache } from "@/hooks/useTorrentInspect";
import type { JackettSearchResult } from "@/types/search";

import { TorrentDetailsDrawer } from "./TorrentDetailsDrawer";

const sampleResult: JackettSearchResult = {
  Title: "Dune.Part.Two.2024.2160p.BluRay.REMUX.DV.HDR.HEVC-GROUP",
  IndexerId: "tracker-fl",
  Size: 50_000_000_000,
  Seeders: 120,
  Leechers: 15,
  Year: 2024,
  InfoHash: "ABCDEF1234567890",
  MagnetUri: "magnet:?xt=urn:btih:abcdef1234567890",
  Link: "https://tracker-fl.example/download/1.torrent",
  Details: "https://tracker-fl.example/details/1",
  DownloadVolumeFactor: 0,
  UploadVolumeFactor: 2,
  Grabs: 450,
  Files: 12,
  MinimumRatio: 1.0,
  MinimumSeedTime: 86400,
  Description: "High bitrate UHD remux release.",
  Imdb: "15239678",
  TMDb: 693134,
  TVDBId: 12345,
  mirrors: [
    {
      Title: "Dune.Part.Two.2024.2160p.BluRay.REMUX.DV.HDR.HEVC-GROUP",
      IndexerId: "tracker-fl",
      Size: 50_000_000_000,
      Seeders: 120,
      Leechers: 15,
      Year: 2024,
      InfoHash: "ABCDEF1234567890",
      MagnetUri: "magnet:?xt=urn:btih:abcdef1234567890",
      Link: "https://tracker-fl.example/download/1.torrent",
      Details: "https://tracker-fl.example/details/1",
      DownloadVolumeFactor: 0,
    },
    {
      Title: "Dune.Part.Two.2024.2160p.BluRay.REMUX.DV.HDR.HEVC-GROUP",
      IndexerId: "tracker-fast",
      Size: 50_000_000_000,
      Seeders: 350,
      Leechers: 25,
      Year: 2024,
      InfoHash: "ABCDEF1234567890",
      MagnetUri: "magnet:?xt=urn:btih:abcdef1234567890",
      Link: "https://tracker-fast.example/download/2.torrent",
      Details: "https://tracker-fast.example/details/2",
      DownloadVolumeFactor: 0.5,
    },
  ],
};

describe("TorrentDetailsDrawer", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    clearTorrentInspectCache();
  });

  it("renders metadata, stats, external links, and switches active tracker mirrors", () => {
    const onClose = vi.fn();
    const onCopy = vi.fn();
    const onToggleSave = vi.fn();
    const onSendToClient = vi.fn();

    render(
      <TorrentDetailsDrawer
        result={sampleResult}
        onClose={onClose}
        onCopy={onCopy}
        isSaved={false}
        onToggleSave={onToggleSave}
        onSendToClient={onSendToClient}
        activeClientName="qBittorrent"
      />
    );

    expect(screen.getByText("Torrent Details")).toBeInTheDocument();
    expect(screen.getByText("Available Trackers (2)")).toBeInTheDocument();
    expect(
      screen.getByText("High bitrate UHD remux release.")
    ).toBeInTheDocument();
    expect(screen.getByText("IMDb")).toBeInTheDocument();
    expect(screen.getByText("TMDb")).toBeInTheDocument();
    expect(screen.getByText("TVDB")).toBeInTheDocument();

    // Switch to second mirror
    const fastMirrorBtn = screen
      .getAllByRole("button", { name: /tracker-fast/i })
      .find((btn) => btn.hasAttribute("aria-pressed"))!;
    fireEvent.click(fastMirrorBtn);
    expect(fastMirrorBtn).toHaveAttribute("aria-pressed", "true");

    // Send active mirror to download client
    fireEvent.click(
      screen.getByRole("button", { name: /Send to qBittorrent/i })
    );
    expect(onSendToClient).toHaveBeenCalledWith(sampleResult.mirrors![1]);

    // Toggle save
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));
    expect(onToggleSave).toHaveBeenCalledWith(sampleResult);
  });

  it("clears copy InfoHash and copy Magnet feedback timers on unmount without pending callbacks", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const onCopy = vi.fn();

    const { unmount } = render(
      <TorrentDetailsDrawer
        result={sampleResult}
        onClose={vi.fn()}
        onCopy={onCopy}
        isSaved={false}
        onToggleSave={vi.fn()}
      />
    );

    const timersBeforeCopy = vi.getTimerCount();
    fireEvent.click(screen.getByRole("button", { name: /Copy Hash/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Copy Magnet$/i }));

    expect(onCopy).toHaveBeenCalledWith("infohash", "ABCDEF1234567890");
    expect(onCopy).toHaveBeenCalledWith(
      "magnet",
      "magnet:?xt=urn:btih:abcdef1234567890"
    );
    expect(screen.getByText("Copied")).toBeInTheDocument();
    expect(screen.getByText("Copied Magnet")).toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(timersBeforeCopy + 2);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    vi.useRealTimers();
  });

  it("links TMDb to /tv/ for TV categories, renders Genres/Tags/Comments, and triggers Find all releases pivot", () => {
    const onPivotMediaSearch = vi.fn();
    const onClose = vi.fn();
    const tvResult: JackettSearchResult = {
      ...sampleResult,
      Title: "Severance.S02E01.2160p.WEB-DL.HEVC-NTb",
      Category: [5040],
      CategoryDesc: "TV/HD",
      TMDb: 95396,
      Imdb: "11280740",
      Genres: ["Sci-Fi", "Thriller"],
      Tags: ["internal", "exclusive"],
      Comments: "https://tracker.example/comments/99",
    };

    render(
      <TorrentDetailsDrawer
        result={tvResult}
        onClose={onClose}
        onCopy={vi.fn()}
        isSaved={false}
        onToggleSave={vi.fn()}
        onPivotMediaSearch={onPivotMediaSearch}
      />
    );

    const tmdbLink = screen.getByRole("link", { name: /TMDb/i });
    expect(tmdbLink).toHaveAttribute(
      "href",
      "https://www.themoviedb.org/tv/95396"
    );

    expect(screen.getByText("Sci-Fi")).toBeInTheDocument();
    expect(screen.getByText("Thriller")).toBeInTheDocument();
    expect(screen.getByText("internal")).toBeInTheDocument();
    const commentsLink = screen.getByRole("link", { name: /Comments/i });
    expect(commentsLink).toHaveAttribute(
      "href",
      "https://tracker.example/comments/99"
    );

    fireEvent.click(screen.getByRole("button", { name: /Find all releases/i }));
    expect(onPivotMediaSearch).toHaveBeenCalledWith(
      expect.objectContaining({
        searchType: "tvsearch",
        imdbId: "tt11280740",
        tmdbId: "95396",
      })
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("normalizes short integer IMDb IDs to canonical 7-digit tt-prefixed URLs and omits invalid 11-digit IMDb IDs", () => {
    const onPivotMediaSearch = vi.fn();
    const { rerender } = render(
      <TorrentDetailsDrawer
        result={{ ...sampleResult, Imdb: 68646 }}
        onClose={vi.fn()}
        onCopy={vi.fn()}
        isSaved={false}
        onToggleSave={vi.fn()}
        onPivotMediaSearch={onPivotMediaSearch}
      />
    );

    const imdbLink = screen.getByRole("link", { name: /IMDb/i });
    expect(imdbLink).toHaveAttribute(
      "href",
      "https://www.imdb.com/title/tt0068646"
    );

    fireEvent.click(screen.getByRole("button", { name: /Find all releases/i }));
    expect(onPivotMediaSearch).toHaveBeenCalledWith(
      expect.objectContaining({
        imdbId: "tt0068646",
      })
    );

    rerender(
      <TorrentDetailsDrawer
        result={{ ...sampleResult, Imdb: "tt12345678901" }}
        onClose={vi.fn()}
        onCopy={vi.fn()}
        isSaved={false}
        onToggleSave={vi.fn()}
      />
    );
    expect(screen.queryByRole("link", { name: /IMDb/i })).toBeNull();
  });

  it("fetches torrent file tree on-demand when Files tab is activated, flags suspicious extensions, and caches per URL", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          source: "torrent",
          name: "Dune.Part.Two.2024",
          info_hash: "abcdef1234567890",
          total_size: 50_000_000_000,
          total_files: 2,
          files: [
            { path: "Dune/movie.mkv", size: 49_999_000_000 },
            { path: "Dune/codec_installer.exe", size: 1_000_000 },
          ],
          truncated: false,
          piece_length: 4_194_304,
          piece_count: 11921,
          is_private: true,
          comment: "Verified release",
          created_by: "mktorrent",
          creation_date: 1700000000,
          trackers: ["https://tracker-fl.example/announce"],
          suspicious_files: ["Dune/codec_installer.exe"],
          extensions: [
            { extension: ".mkv", count: 1, total_size: 49_999_000_000 },
            { extension: ".exe", count: 1, total_size: 1_000_000 },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <TorrentDetailsDrawer
        result={sampleResult}
        onClose={vi.fn()}
        onCopy={vi.fn()}
        isSaved={false}
        onToggleSave={vi.fn()}
      />
    );

    // Must NOT fetch until Files tab is opened
    expect(fetchMock).not.toHaveBeenCalled();

    const filesTab = screen.getByRole("tab", { name: /Files/i });
    fireEvent.click(filesTab);

    await waitFor(() => {
      expect(screen.getByText("movie.mkv")).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText(/Suspicious executable file detected/i)
    ).toBeInTheDocument();
    expect(screen.getByText("Private")).toBeInTheDocument();

    // Filter files by filename
    fireEvent.change(screen.getByLabelText(/Filter torrent files/i), {
      target: { value: "codec" },
    });
    await waitFor(() => {
      expect(screen.queryByText("movie.mkv")).not.toBeInTheDocument();
    });
    expect(screen.getByText("codec_installer.exe")).toBeInTheDocument();

    // Switching back to Overview and then Files uses session cache (no 2nd fetch)
    fireEvent.click(screen.getByRole("tab", { name: /Overview/i }));
    fireEvent.click(filesTab);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shows magnet-only explanatory state when no .torrent Link exists", async () => {
    const { mirrors: _mirrors, ...magnetOnlyBase } = sampleResult;
    render(
      <TorrentDetailsDrawer
        result={{
          ...magnetOnlyBase,
          Link: "",
        }}
        onClose={vi.fn()}
        onCopy={vi.fn()}
        isSaved={false}
        onToggleSave={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("tab", { name: /Files/i }));
    expect(await screen.findByText(/Magnet-only release/i)).toBeInTheDocument();
  });
});
