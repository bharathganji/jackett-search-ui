import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Header } from "./Header";

describe("Header", () => {
  it("renders the brand logo/title as a clickable homepage link that preserves h1 and invokes onResetHome", async () => {
    const onResetHome = vi.fn();
    const user = userEvent.setup();

    render(<Header onResetHome={onResetHome} />);

    const heading = screen.getByRole("heading", {
      level: 1,
      name: /jackett search/i,
    });
    expect(heading).toBeInTheDocument();

    const homeLink = screen.getByRole("link", {
      name: /jackett search.*return to homepage/i,
    });
    expect(homeLink).toHaveAttribute("href", "/");
    expect(homeLink).toContainElement(heading);

    await user.click(homeLink);
    expect(onResetHome).toHaveBeenCalledTimes(1);
  });

  it("does not intercept modified clicks (Ctrl/Cmd+click) on the homepage link", () => {
    const onResetHome = vi.fn();
    render(<Header onResetHome={onResetHome} />);

    const homeLink = screen.getByRole("link", {
      name: /jackett search.*return to homepage/i,
    });

    fireEvent.click(homeLink, { ctrlKey: true });
    fireEvent.click(homeLink, { metaKey: true });
    expect(onResetHome).not.toHaveBeenCalled();
  });

  it("renders the Home action button only when showHomeAction is true and invokes onResetHome", async () => {
    const onResetHome = vi.fn();
    const user = userEvent.setup();

    const { rerender } = render(
      <Header onResetHome={onResetHome} showHomeAction={false} />
    );

    expect(
      screen.queryByRole("button", { name: /^home$/i })
    ).not.toBeInTheDocument();

    rerender(<Header onResetHome={onResetHome} showHomeAction={true} />);

    const homeButton = screen.getByRole("button", { name: /^home$/i });
    expect(homeButton).toBeInTheDocument();

    await user.click(homeButton);
    expect(onResetHome).toHaveBeenCalledTimes(1);
  });

  it("shows inline Retry clients button when client discovery fails with no active client", async () => {
    const onRefreshDownloadClients = vi.fn().mockResolvedValue(true);
    const user = userEvent.setup();

    render(
      <Header
        downloadClients={[]}
        activeDownloadClient={null}
        downloadClientsError="Download client lookup failed (HTTP 503)"
        onRefreshDownloadClients={onRefreshDownloadClients}
      />
    );

    const retryBtn = screen.getByRole("button", { name: /retry clients/i });
    expect(retryBtn).toBeInTheDocument();
    await user.click(retryBtn);
    expect(onRefreshDownloadClients).toHaveBeenCalledTimes(1);
  });

  it("renders the Incognito toggle button with aria-pressed, tooltip, and active state", async () => {
    const onToggleIncognito = vi.fn();
    const user = userEvent.setup();

    const { rerender } = render(
      <Header isIncognito={false} onToggleIncognito={onToggleIncognito} />
    );

    const toggleBtn = screen.getByRole("button", {
      name: /enable incognito mode/i,
    });
    expect(toggleBtn).toHaveAttribute("aria-pressed", "false");
    expect(toggleBtn).toHaveAttribute(
      "title",
      "Enable Incognito mode (Alt+Shift+I)"
    );

    await user.click(toggleBtn);
    expect(onToggleIncognito).toHaveBeenCalledTimes(1);

    rerender(
      <Header isIncognito={true} onToggleIncognito={onToggleIncognito} />
    );

    const activeBtn = screen.getByRole("button", {
      name: /exit incognito mode/i,
    });
    expect(activeBtn).toHaveAttribute("aria-pressed", "true");
    expect(activeBtn).toHaveAttribute(
      "title",
      "Exit Incognito mode (Alt+Shift+I)"
    );
    expect(activeBtn.className).toContain("bg-primary");
  });
});
