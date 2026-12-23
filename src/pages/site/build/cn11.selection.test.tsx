/* CN-11 H33: the step selected on a map is the address, and stays selected and in view on the List, and after a reload. */
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { addressedStep, landWhenDrawn, mapTileOf, useSelectionAddress, writeSelection } from "./selectionAddress";

beforeEach(() => {
  document.body.innerHTML = "";
  window.history.replaceState({ key: "k" }, "", "/b2/bakery?tab=build");
});

describe("the address follows the selection", () => {
  it("writes the step's address over the entry, keeping the router's state and the query", () => {
    const length = window.history.length;
    writeSelection("n4");
    expect(window.location.pathname + window.location.search + window.location.hash).toBe("/b2/bakery?tab=build#node-n4");
    expect(window.history.state).toEqual({ key: "k" });
    expect(window.history.length).toBe(length);
    expect(addressedStep()).toBe("n4");
    writeSelection(null);
    expect(window.location.hash).toBe("");
  });

  it("leaves the address a page opened with, and one that names a comment, until something is selected", () => {
    window.history.replaceState(null, "", "#comment-c1");
    const { rerender } = renderHook(({ id }: { id: string | null }) => useSelectionAddress(id), { initialProps: { id: null } as { id: string | null } });
    expect(window.location.hash).toBe("#comment-c1");
    writeSelection(null);
    expect(window.location.hash).toBe("#comment-c1");
    rerender({ id: "n2" });
    expect(window.location.hash).toBe("#node-n2");
    rerender({ id: null });
    expect(window.location.hash).toBe("");
  });

  it("writes nothing where the page keeps no shared selection", () => {
    renderHook(() => useSelectionAddress("n2", false));
    expect(window.location.hash).toBe("");
  });
});

describe("a map's tile lands where the List's does", () => {
  it("waits for a map that is still loading, then brings its tile to the middle", () => {
    vi.useFakeTimers();
    const land = vi.fn();
    act(() => void landWhenDrawn(() => mapTileOf("n4")));
    vi.advanceTimersByTime(100);
    const tile = document.createElement("div");
    tile.dataset.tileWrap = "n4";
    tile.scrollIntoView = land;
    document.body.append(tile);
    vi.advanceTimersByTime(100);
    expect(land).toHaveBeenCalledTimes(1);
    expect(land.mock.calls[0][0]).toMatchObject({ block: "center" });
    vi.useRealTimers();
  });
});
