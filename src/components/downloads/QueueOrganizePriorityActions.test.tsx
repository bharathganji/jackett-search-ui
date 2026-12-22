import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { QueueOrganizePriorityActions } from "./QueueOrganizePriorityActions";

describe("QueueOrganizePriorityActions", () => {
  it("invokes priority actions and renders sequential state labels for single torrent", () => {
    const onPriorityAction = vi.fn();
    render(
      <QueueOrganizePriorityActions
        disabled={false}
        isSingleTorrent={true}
        supportsSequential={true}
        initialSequential={true}
        initialFirstLastPiecePrio={false}
        onPriorityAction={onPriorityAction}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Move to top/i }));
    fireEvent.click(screen.getByRole("button", { name: /Sequential: On/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /First\/Last pieces: Off/i })
    );

    expect(onPriorityAction).toHaveBeenCalledWith("top_prio");
    expect(onPriorityAction).toHaveBeenCalledWith("toggle_sequential");
    expect(onPriorityAction).toHaveBeenCalledWith("toggle_first_last_prio");
  });
});
