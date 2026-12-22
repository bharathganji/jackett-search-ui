import { createRef } from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DownloadClientInfo } from "@/lib/api";

import { DownloadQueueHeader } from "./DownloadQueueHeader";

const makeClient = (
  id: string,
  name: string,
  type: "qbittorrent" | "transmission"
): DownloadClientInfo => ({
  id,
  type,
  name,
  configured: true,
  reachable: true,
  categories: [],
  category_save_paths: {},
  available_tags: [],
  default_save_path: null,
  default_category: null,
  default_tags: [],
  default_paused: false,
  supports_categories: type === "qbittorrent",
  supports_tags: true,
  supports_paused: true,
  supports_save_path: true,
});

describe("DownloadQueueHeader", () => {
  it("renders static client name when only one client exists", () => {
    const c1 = makeClient("qb", "qBittorrent", "qbittorrent");
    render(
      <DownloadQueueHeader
        titleId="title-1"
        clientName="qBittorrent"
        clients={[c1]}
        resolvedClientId="qb"
        onSelectClient={vi.fn()}
        torrentCount={1}
        loading={false}
        onRefresh={vi.fn()}
        onClose={vi.fn()}
        closeBtnRef={createRef()}
      />
    );

    expect(
      screen.queryByRole("combobox", { name: /Select download client/i })
    ).not.toBeInTheDocument();
    expect(screen.getByText("qBittorrent · 1 torrent")).toBeInTheDocument();
  });

  it("renders inline client switcher when 2+ clients exist and invokes onSelectClient", () => {
    const c1 = makeClient("qb", "qBittorrent", "qbittorrent");
    const c2 = makeClient("tr", "Transmission", "transmission");
    const onSelectClient = vi.fn();

    render(
      <DownloadQueueHeader
        titleId="title-2"
        clientName="qBittorrent"
        clients={[c1, c2]}
        resolvedClientId="qb"
        onSelectClient={onSelectClient}
        torrentCount={4}
        loading={false}
        onRefresh={vi.fn()}
        onClose={vi.fn()}
        closeBtnRef={createRef()}
      />
    );

    const select = screen.getByRole("combobox", {
      name: /Select download client/i,
    });
    expect(select).toHaveValue("qb");
    fireEvent.change(select, { target: { value: "tr" } });
    expect(onSelectClient).toHaveBeenCalledWith("tr");
  });
});
