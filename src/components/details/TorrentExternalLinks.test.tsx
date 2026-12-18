import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { TorrentExternalLinks } from "./TorrentExternalLinks";

describe("TorrentExternalLinks", () => {
  it("renders external links for IMDb, TMDb movie/tv, TVDB, and Comments", () => {
    render(
      <TorrentExternalLinks
        imdbUrl="https://www.imdb.com/title/tt1234567/"
        normalizedImdb="tt1234567"
        tmdb={42}
        tvdb={99}
        isTv={true}
        commentsUrl="https://tracker.example/comments/1"
        genres={["Sci-Fi", "Drama"]}
        tags={["4K", "HDR"]}
      />
    );

    expect(screen.getByRole("link", { name: /IMDb/i })).toHaveAttribute(
      "href",
      "https://www.imdb.com/title/tt1234567/"
    );
    expect(screen.getByRole("link", { name: /TMDb/i })).toHaveAttribute(
      "href",
      "https://www.themoviedb.org/tv/42"
    );
    expect(screen.getByRole("link", { name: /TVDB/i })).toHaveAttribute(
      "href",
      "https://thetvdb.com/dereferrer/series/99"
    );
    expect(screen.getByRole("link", { name: /Comments/i })).toHaveAttribute(
      "href",
      "https://tracker.example/comments/1"
    );
    expect(screen.getByText("Sci-Fi")).toBeInTheDocument();
    expect(screen.getByText("4K")).toBeInTheDocument();
  });

  it("uses movie path for TMDb when isTv is false and fires onPivotMediaSearch", async () => {
    const user = userEvent.setup();
    const onPivot = vi.fn();

    render(
      <TorrentExternalLinks
        imdbUrl={null}
        normalizedImdb={null}
        tmdb={100}
        tvdb={null}
        isTv={false}
        commentsUrl="#"
        genres={[]}
        tags={[]}
        onPivotMediaSearch={onPivot}
      />
    );

    expect(screen.getByRole("link", { name: /TMDb/i })).toHaveAttribute(
      "href",
      "https://www.themoviedb.org/movie/100"
    );
    expect(
      screen.queryByRole("link", { name: /Comments/i })
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Find all releases/i })
    );
    expect(onPivot).toHaveBeenCalledTimes(1);
  });

  it("renders nothing when all metadata and links are empty", () => {
    const { container } = render(
      <TorrentExternalLinks
        imdbUrl={null}
        normalizedImdb={null}
        tmdb={null}
        tvdb={null}
        isTv={false}
        commentsUrl="#"
        genres={[]}
        tags={[]}
      />
    );

    expect(container.firstChild).toBeNull();
  });
});
