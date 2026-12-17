import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DownloadLinkIcon } from "./DownloadLinkIcon";

describe("DownloadLinkIcon", () => {
  it("renders Magnet icon for magnet: URIs and ExternalLink icon otherwise", () => {
    const { container, rerender } = render(
      <DownloadLinkIcon link="magnet:?xt=urn:btih:123" />
    );
    expect(container.querySelector(".lucide-magnet")).toBeInTheDocument();

    rerender(<DownloadLinkIcon link="https://example.com/file.torrent" />);
    expect(
      container.querySelector(".lucide-external-link")
    ).toBeInTheDocument();

    rerender(<DownloadLinkIcon />);
    expect(
      container.querySelector(".lucide-external-link")
    ).toBeInTheDocument();
  });
});
