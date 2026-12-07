// SW-02 P3: "Sent together" in the computer's selection bar, shown only when the page offers it.

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SelectionBar } from "./removePieces";

afterEach(cleanup);

const bar = { phone: false, count: 3, holds: { tiles: 3, sessions: 0 }, moveTo: { sessions: [], parts: [] }, onMoveToSession: () => undefined, onMoveToPart: () => undefined, onRemove: () => undefined, onClear: () => undefined };

describe("Sent together (SW-02 P3)", () => {
  it("is a button in the selection bar when the page offers it, and calls it", () => {
    const onSentTogether = vi.fn();
    render(<SelectionBar {...bar} onSentTogether={onSentTogether} />);
    fireEvent.click(screen.getByRole("button", { name: "Sent together" }));
    expect(onSentTogether).toHaveBeenCalledTimes(1);
  });

  it("is not there when the chosen tiles cannot be sent together", () => {
    render(<SelectionBar {...bar} />);
    expect(screen.queryByTestId("selection-sent-together")).toBeNull();
  });
});
