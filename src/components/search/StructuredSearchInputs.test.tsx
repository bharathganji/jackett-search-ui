import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { StructuredSearchParams } from "@/types/search";

import { StructuredSearchInputs } from "./StructuredSearchInputs";

function makeParams(
  overrides: Partial<StructuredSearchParams> = {}
): StructuredSearchParams {
  return {
    searchType: "movie",
    imdbId: "",
    tmdbId: "",
    tvdbId: "",
    year: "",
    season: "",
    ep: "",
    ...overrides,
  };
}

describe("StructuredSearchInputs", () => {
  it("renders movie fields and hides TV-only fields in movie mode", () => {
    const onChange = vi.fn();
    render(<StructuredSearchInputs value={makeParams()} onChange={onChange} />);

    expect(screen.getByLabelText("IMDb ID")).toBeInTheDocument();
    expect(screen.getByLabelText("TMDb ID")).toBeInTheDocument();
    expect(screen.getByLabelText("Year")).toBeInTheDocument();
    expect(screen.queryByLabelText("TVDB ID")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Season")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Episode")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Year"), {
      target: { value: "1999" },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ year: "1999" })
    );
  });

  it("renders TV fields and hides Year in tvsearch mode", () => {
    const onChange = vi.fn();
    render(
      <StructuredSearchInputs
        value={makeParams({ searchType: "tvsearch" })}
        onChange={onChange}
      />
    );

    expect(screen.queryByLabelText("Year")).not.toBeInTheDocument();
    expect(screen.getByLabelText("TVDB ID")).toBeInTheDocument();
    expect(screen.getByLabelText("Season")).toBeInTheDocument();
    expect(screen.getByLabelText("Episode")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Season"), {
      target: { value: "2" },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ season: "2" })
    );

    fireEvent.change(screen.getByLabelText("Episode"), {
      target: { value: "05" },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ ep: "05" })
    );
  });

  it("normalizes IMDb, TMDb, and TVDB URLs on blur and paste", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <StructuredSearchInputs
        value={makeParams({ searchType: "movie" })}
        onChange={onChange}
      />
    );

    const imdbInput = screen.getByLabelText("IMDb ID");
    fireEvent.paste(imdbInput, {
      clipboardData: {
        getData: () => "https://www.imdb.com/title/tt0133093/",
      },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ imdbId: "tt0133093" })
    );

    onChange.mockClear();
    fireEvent.blur(imdbInput, {
      target: { value: "https://www.imdb.com/title/tt0133093/" },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ imdbId: "tt0133093" })
    );

    onChange.mockClear();
    const tmdbInput = screen.getByLabelText("TMDb ID");
    fireEvent.paste(tmdbInput, {
      clipboardData: {
        getData: () => "https://www.themoviedb.org/tv/1396-breaking-bad",
      },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ tmdbId: "1396", searchType: "tvsearch" })
    );

    onChange.mockClear();
    rerender(
      <StructuredSearchInputs
        value={makeParams({ searchType: "tvsearch" })}
        onChange={onChange}
      />
    );
    const tvdbInput = screen.getByLabelText("TVDB ID");
    fireEvent.paste(tvdbInput, {
      clipboardData: {
        getData: () => "https://thetvdb.com/dereferrer/series/81189",
      },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ tvdbId: "81189" })
    );

    onChange.mockClear();
    fireEvent.blur(tvdbInput, {
      target: { value: "https://thetvdb.com/dereferrer/series/81189" },
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ tvdbId: "81189" })
    );
  });

  it("displays validation alerts for invalid IMDb, TMDb, TVDB, and year values", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <StructuredSearchInputs
        value={makeParams({
          searchType: "movie",
          imdbId: "invalid-imdb",
          tmdbId: "abc",
          year: "1700",
        })}
        onChange={onChange}
      />
    );

    expect(screen.getByLabelText("IMDb ID")).toHaveAttribute(
      "aria-invalid",
      "true"
    );
    expect(screen.getByLabelText("TMDb ID")).toHaveAttribute(
      "aria-invalid",
      "true"
    );
    expect(screen.getByLabelText("Year")).toHaveAttribute(
      "aria-invalid",
      "true"
    );
    expect(screen.getByText("1870–2100")).toBeInTheDocument();

    // Blur with invalid value does not trigger onChange
    fireEvent.blur(screen.getByLabelText("IMDb ID"), {
      target: { value: "invalid-imdb" },
    });
    expect(onChange).not.toHaveBeenCalled();

    rerender(
      <StructuredSearchInputs
        value={makeParams({
          searchType: "tvsearch",
          tvdbId: "not-a-number",
        })}
        onChange={onChange}
      />
    );
    expect(screen.getByLabelText("TVDB ID")).toHaveAttribute(
      "aria-invalid",
      "true"
    );
  });
});
