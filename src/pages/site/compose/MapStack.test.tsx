// MS-13 Parts 3 and 4 — the map for readers and phones: a reader's canvas at the reader's width with nothing that edits; below 768
// wide the stack: boxes one above the next in reading order, frames round their boxes, lines become words, two-way arrows become
// words, and a tile still opens its Full prompt window.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mapSandboxFixture, type MapSandboxName } from "@/dev/fixtures/mapSandbox";
import { MAP_WIDTH } from "@/lib/build/mapGeometry";
import { boxes, mapLayoutOf, type MapLayout } from "@/lib/build/mapLayout";
import { startFromBuild } from "@/lib/build/mapStart";

import { MapCanvas } from "./MapCanvas";
import { MapStack, MAP_STACK_COPY } from "./MapStack";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function build(name: MapSandboxName) {
  const fixture = mapSandboxFixture(name);
  const props = { steps: [...fixture.steps], groups: [...fixture.groups], files: [...fixture.files], making: fixture.making, results: fixture.results };
  // The stored layout where the fixture has one (the removed tile's), else the plain arrangement.
  return { ...props, plain: mapLayoutOf(props.making) ?? startFromBuild(props.steps, props.groups, props.making, props.results) };
}

const words = (tile: string) => [...document.querySelectorAll(`[data-testid="map-tile"][data-tile-id="${tile}"] [data-testid="map-tile-words"] li`)].map((el) => el.textContent);

describe("a reader's canvas", () => {
  it("is drawn at the reader's width, scaled down by proportions, and never up past the maker's", () => {
    const { plain, ...props } = build("supportInbox");
    const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get");
    width.mockReturnValue(700);
    render(<MapCanvas layout={{ ...plain, width: MAP_WIDTH.standard }} {...props} mode="reader" />);
    expect(parseFloat(screen.getByTestId("map-canvas").style.width)).toBe(700);
    cleanup();
    width.mockReturnValue(1400);
    render(<MapCanvas layout={{ ...plain, width: MAP_WIDTH.standard }} {...props} mode="reader" />);
    expect(parseFloat(screen.getByTestId("map-canvas").style.width)).toBe(MAP_WIDTH.standard);
  });

  it("has nothing that edits: no focusable box, no handle, no placeholder, no input", () => {
    const { plain, ...props } = build("supportInbox");
    render(<MapCanvas layout={plain} {...props} mode="reader" />);
    expect(screen.queryByTestId("map-width-handle")).toBeNull();
    expect(screen.queryByTestId("map-box-handle")).toBeNull();
    expect(screen.queryByTestId("map-line-hit")).toBeNull();
    expect(document.querySelector("input, textarea")).toBeNull();
    expect(screen.getAllByTestId("map-box").every((box) => box.getAttribute("tabindex") === null)).toBe(true);
    expect(document.body.textContent).not.toMatch(/Add an explanation|Add a title/);
  });

  it("leaves out a tile the build no longer has, and a tile no box holds", () => {
    const { plain, ...props } = build("removedTile");
    const reader = render(<MapCanvas layout={plain} {...props} mode="reader" />);
    expect(reader.container.textContent).not.toContain("Removed from the build");
    expect(screen.queryByTestId("map-removed-tile")).toBeNull();
    cleanup();
    const maker = render(<MapCanvas layout={plain} {...props} mode="maker" />);
    expect(maker.container.textContent).toContain("Removed from the build");
    cleanup();
    // A tile left out of every box is not drawn for a reader.
    const placed = boxes(plain).flatMap((box) => box.tiles);
    const left = placed[placed.length - 1];
    const without = JSON.parse(JSON.stringify(plain), (_key, value) => (value && value.kind === "box" ? { ...value, tiles: value.tiles.filter((id: string) => id !== left) } : value)) as MapLayout;
    render(<MapCanvas layout={without} {...props} mode="reader" />);
    expect(document.querySelector(`[data-testid="map-tile"][data-tile-id="${left}"]`)).toBeNull();
  });

  it("a tile opens its Full prompt window", () => {
    const { plain, ...props } = build("supportInbox");
    const open = vi.fn();
    render(<MapCanvas layout={plain} {...props} mode="reader" onOpenTile={open} />);
    const tile = screen.getAllByTestId("map-tile")[0];
    fireEvent.click(within(tile).getAllByRole("group")[0]);
    expect(open).toHaveBeenCalledWith(tile.dataset.tileId);
  });
});

describe("the phone's stack", () => {
  it("draws the boxes one above the next, in the build's order, with their frames", () => {
    const { plain, ...props } = build("supportInbox");
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(343);
    render(<MapStack layout={plain} {...props} mode="reader" />);
    expect(parseFloat(screen.getByTestId("map-canvas").style.width)).toBe(343);
    const order = screen.getAllByTestId("map-tile").map((tile) => tile.dataset.tileId);
    expect(order).toEqual(["p1", "f2", "p3", "p4", "c5", "k6", "a7", "t8", "r9"]);
    // Boxes stack: each starts below the one before (their top is computed from the one above's bottom).
    const tops = screen.getAllByTestId("map-box").map((box) => ({ top: parseFloat(box.style.top), bottom: parseFloat(box.style.top) + parseFloat(box.style.height), left: parseFloat(box.style.left) }));
    for (let at = 1; at < tops.length; at += 1) expect(tops[at].top).toBeGreaterThanOrEqual(tops[at - 1].bottom);
    expect(new Set(tops.map((box) => box.left)).size).toBeLessThanOrEqual(2);
    // The parts are frames round their stacked boxes, named on their tabs.
    expect(document.querySelectorAll('[data-testid="map-frame-tab"]').length).toBeGreaterThanOrEqual(2);
    // No lines, no counter: the words stand for them.
    expect(screen.queryAllByTestId("map-line")).toHaveLength(0);
    expect(screen.queryByTestId("map-hidden-counter")).toBeNull();
  });

  it("says in words what each tile uses, in place of its lines", () => {
    const { plain, ...props } = build("supportInbox");
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(343);
    render(<MapStack layout={plain} {...props} mode="reader" />);
    expect(words("f2")).toEqual(["Uses Prompt 1"]);
    expect(words("c5")).toEqual(["Uses Prompt 4"]);
    expect(words("k6")).toEqual(["Tests Code 5"]);
    expect(words("p3")).toContain("Uses Prompt 4");
    expect(words("r9")).toEqual(["Comes from Agent 7"]);
    expect(words("p1")).toEqual([]);
  });

  it("says in words what happens at the same time, on both ends of a two-way arrow", () => {
    const { plain, ...props } = build("supportInbox");
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(343);
    render(<MapStack layout={{ ...plain, twoWay: [{ a: { tile: "p1" }, b: { tile: "p4" } }] }} {...props} mode="reader" />);
    expect(words("p1")).toEqual(["Happens at the same time as Prompt 4"]);
    expect(words("p4")).toEqual(["Happens at the same time as Prompt 1"]);
  });

  it("says a hidden line in words too, since there is nothing to clutter", () => {
    const { plain, ...props } = build("supportInbox");
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(343);
    render(<MapStack layout={{ ...plain, hiddenLinks: ["p1>f2:uses", "f2>p1:uses"] }} {...props} mode="reader" />);
    expect(words("f2")).toEqual(["Uses Prompt 1"]);
  });

  it("a tile still opens its Full prompt window", () => {
    const { plain, ...props } = build("supportInbox");
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(343);
    const open = vi.fn();
    render(<MapStack layout={plain} {...props} mode="reader" onOpenTile={open} />);
    const tile = screen.getAllByTestId("map-tile")[1];
    fireEvent.click(within(tile).getAllByRole("group")[0]);
    expect(open).toHaveBeenCalledWith("f2");
  });

  it("stacks all 50 tiles in build order, drawing the near ones and the rest empty", () => {
    const { plain, ...props } = build("fiftyTiles");
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(375);
    render(<MapStack layout={plain} {...props} mode="reader" />);
    const ids = screen.getAllByTestId("map-tile").map((tile) => Number(tile.dataset.tileId?.replace(/\D/g, "")));
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
    expect(MAP_STACK_COPY.wider).toBe("Open on a wider screen to arrange the map.");
  });
});
