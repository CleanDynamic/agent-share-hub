// MS-13 — the canvas's size in the editor, on the support inbox and the fifty-tile build: the width handle (a drag that snaps,
// a width a box can't take refused by name, the keyboard), the minimap, and only the boxes near the screen drawn.

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mapSandboxFixture, type MapSandboxName } from "@/dev/fixtures/mapSandbox";
import { MAP_WIDTH } from "@/lib/build/mapGeometry";
import { boxes, type MapLayout } from "@/lib/build/mapLayout";
import { startFromBuild } from "@/lib/build/mapStart";

import { BuildAnnouncer } from "./BuildAnnouncer";
import { MapCanvas } from "./MapCanvas";
import { MapEditor, useMapEditorFor } from "./MapEditor";
import type { MapEditor as MapEditorState } from "./useMapEditor";

function screenWidth(px: number) {
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    return { matches: min ? px >= Number(min[1]) : max ? px <= Number(max[1]) : false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined };
  });
}
/** jsdom has no PointerEvent: pointer events would arrive without their position. */
class TestPointerEvent extends MouseEvent {
  pointerId: number;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
  }
}
beforeEach(() => {
  screenWidth(1280);
  vi.stubGlobal("PointerEvent", TestPointerEvent);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const buildOf = (name: MapSandboxName) => {
  const fixture = mapSandboxFixture(name);
  return [[...fixture.steps], [...fixture.groups], fixture.making, fixture.results] as const;
};

function draw(name: MapSandboxName = "supportInbox", over: (plain: MapLayout) => MapLayout = (plain) => plain) {
  const fixture = mapSandboxFixture(name);
  const build = { steps: [...fixture.steps], groups: [...fixture.groups], files: [...fixture.files], making: fixture.making, results: fixture.results };
  const stored = over(startFromBuild(build.steps, build.groups, build.making, build.results));
  const save = vi.fn((_layout: MapLayout) => Promise.resolve({}));
  const held: { editor: MapEditorState } = { editor: null as unknown as MapEditorState };
  function Harness() {
    const editor = useMapEditorFor({ ...build, stored, save });
    held.editor = editor;
    return <MapEditor editor={editor} {...build} />;
  }
  render(
    <BuildAnnouncer>
      <Harness />
    </BuildAnnouncer>,
  );
  return {
    save,
    stored,
    get layout() {
      return held.editor.layout;
    },
  };
}

const handle = () => screen.getByTestId("map-width-handle");
const readout = () => screen.getByTestId("map-width-readout").textContent;
const announced = () => screen.getByTestId("build-announcer").textContent ?? "";
const drag = (to: number, release = true) => {
  fireEvent.pointerDown(handle(), { clientX: 0, button: 0, pointerId: 1 });
  fireEvent.pointerMove(handle(), { clientX: to, pointerId: 1 });
  if (release) fireEvent.pointerUp(handle(), { clientX: to, pointerId: 1 });
};

describe("the width handle", () => {
  it("is on the canvas's right edge, a slider with the width and its preset", () => {
    draw("supportInbox", (plain) => ({ ...plain, width: MAP_WIDTH.standard }));
    expect(handle().getAttribute("role")).toBe("slider");
    expect(handle().getAttribute("aria-valuenow")).toBe("960");
    expect(handle().getAttribute("aria-valuemin")).toBe("640");
    expect(handle().getAttribute("aria-valuemax")).toBe("1600");
    expect(handle().getAttribute("aria-valuetext")).toBe("960 px · Standard");
    expect(handle().tabIndex).toBe(0);
    expect(readout()).toBe("960 px · Standard");
  });

  it("a drag snaps to a preset within 24px and to the 12px grid otherwise, and one release is one undo step", async () => {
    const map = draw("supportInbox", (plain) => ({ ...plain, width: MAP_WIDTH.standard }));
    drag(236 - 8);
    // 960 + 228 = 1188, within 24px of wide.
    expect(map.layout.width).toBe(1200);
    expect(readout()).toBe("1200 px · Wide");
    await waitFor(() => expect(announced()).toMatch(/Canvas width 1200 px · Wide/));
    await waitFor(() => expect(map.save).toHaveBeenCalled());
    drag(-70);
    // 1200 - 70 = 1130: no preset near, the grid's 1128.
    expect(map.layout.width).toBe(1128);
    expect(readout()).toBe("1128 px");
    fireEvent.keyDown(screen.getByTestId("map-canvas-column"), { key: "z", ctrlKey: true });
    expect(map.layout.width).toBe(1200);
  });

  it("shows where the edge would land while dragging, and leaves the layout alone until the release", () => {
    const map = draw("supportInbox", (plain) => ({ ...plain, width: MAP_WIDTH.standard }));
    drag(-240, false);
    expect(screen.getByTestId("map-width-guide")).toBeTruthy();
    expect(readout()).toBe("720 px · Narrow");
    expect(map.layout.width).toBe(960);
    fireEvent.pointerUp(handle(), { clientX: -240, pointerId: 1 });
    expect(map.layout.width).toBe(720);
    expect(screen.queryByTestId("map-width-guide")).toBeNull();
  });

  it("refuses a width that would make a box narrower than the minimum, naming the box, and keeps the width", async () => {
    const map = draw("supportInbox", (plain) => {
      const row = boxes(plain);
      return { ...plain, width: MAP_WIDTH.standard, root: { kind: "split", id: "across-all", dir: "across", sizes: row.map(() => 1 / row.length), children: row } };
    });
    drag(-400, false);
    expect(readout()).toMatch(/^Box .+ needs at least 160 px$/);
    fireEvent.pointerUp(handle(), { clientX: -400, pointerId: 1 });
    expect(map.layout.width).toBe(960);
    expect(map.save).not.toHaveBeenCalled();
    // The keyboard is refused the same way, and says so aloud.
    fireEvent.keyDown(handle(), { key: "Home" });
    expect(map.layout.width).toBe(960);
    await waitFor(() => expect(announced()).toMatch(/^Box .+ needs at least 160 px$/));
    expect(readout()).toMatch(/needs at least 160 px/);
  });

  it("moves with the arrow keys by one grid column, with no catch to a preset, and Home and End go to the ends", () => {
    const map = draw("supportInbox", (plain) => ({ ...plain, width: MAP_WIDTH.standard }));
    fireEvent.keyDown(handle(), { key: "ArrowRight" });
    expect(map.layout.width).toBe(972);
    fireEvent.keyDown(handle(), { key: "ArrowRight" });
    expect(map.layout.width).toBe(984);
    fireEvent.keyDown(handle(), { key: "ArrowLeft" });
    fireEvent.keyDown(handle(), { key: "ArrowLeft" });
    expect(map.layout.width).toBe(960);
    fireEvent.keyDown(handle(), { key: "End" });
    expect(map.layout.width).toBe(MAP_WIDTH.max);
    fireEvent.keyDown(handle(), { key: "ArrowRight" });
    expect(map.layout.width).toBe(MAP_WIDTH.max);
    fireEvent.keyDown(handle(), { key: "Home" });
    expect(map.layout.width).toBe(MAP_WIDTH.min);
  });

  it("is in the tab order, and the keys it uses do not reach the editor's own", () => {
    const map = draw();
    handle().focus();
    expect(document.activeElement).toBe(handle());
    const before = map.layout.root;
    fireEvent.keyDown(handle(), { key: "ArrowDown" });
    expect(map.layout.root).toBe(before);
    act(() => undefined);
  });
});

describe("big builds", () => {
  const scroll = () => screen.getByTestId("map-scroll");

  it("shows a minimap over 20 tiles, aria-hidden, with a box outline for each box and the view as a frame", () => {
    draw("fiftyTiles");
    const map = screen.getByTestId("map-minimap");
    expect(map.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getAllByTestId("map-minimap-box").length).toBe(boxes(startFromBuild(...buildOf("fiftyTiles"))).length);
    expect(screen.getByTestId("map-minimap-frame")).toBeTruthy();
    expect(map.querySelector("button, a, input, [tabindex]")).toBeNull();
  });

  it("shows none on a small map", () => {
    draw("supportInbox");
    expect(screen.queryByTestId("map-minimap")).toBeNull();
  });

  it("a click in the minimap scrolls the canvas there, and so does dragging", () => {
    draw("fiftyTiles");
    const map = screen.getByTestId("map-minimap");
    const frame = screen.getByTestId("map-minimap-frame");
    const height = Number(map.style.height.replace("px", ""));
    expect(scroll().scrollTop).toBe(0);
    fireEvent.pointerDown(map, { clientY: 4 + height / 2, pointerId: 1 });
    const middle = scroll().scrollTop;
    expect(middle).toBeGreaterThan(0);
    fireEvent.pointerMove(map, { clientY: 4 + height - 1, pointerId: 1 });
    expect(scroll().scrollTop).toBeGreaterThan(middle);
    fireEvent.pointerUp(map, { pointerId: 1 });
    fireEvent.pointerMove(map, { clientY: 4, pointerId: 1 });
    // Let go: moving no longer scrolls.
    expect(scroll().scrollTop).toBeGreaterThan(middle);
    expect(frame).toBeTruthy();
  });

  it("the toolbar and Sources stay where they are: the canvas scrolls in a well of its own", () => {
    draw("fiftyTiles");
    expect(scroll().style.overflow).toBe("auto");
    expect(scroll().style.maxHeight).not.toBe("");
    expect(screen.getByTestId("map-toolbar").closest('[data-testid="map-scroll"]')).toBeNull();
    expect(screen.getByTestId("map-sources").closest('[data-testid="map-scroll"]')).toBeNull();
  });

  it("choosing a session in Sources scrolls to its box in the well, and flashes it once", () => {
    draw("fiftyTiles");
    const box = document.querySelector<HTMLElement>('[data-testid="map-box"][data-box-id="m-box-typed-f8"]') as HTMLElement;
    const rects = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const top = this.dataset.testid === "map-scroll" ? 0 : this.dataset.boxId ? parseFloat(this.style.top) : 0;
      return { top, bottom: top + 100, left: 0, right: 100, width: 100, height: 100, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
    const row = document.querySelector('[data-testid="map-source-session"][data-key="typed-f8"] button') as HTMLElement;
    fireEvent.click(row);
    expect(scroll().scrollTop).toBeGreaterThan(1000);
    expect(scroll().scrollTop).toBeCloseTo(parseFloat(box.style.top) - 12, 0);
    expect(box.getAttribute("data-outlined")).toBe("true");
    rects.mockRestore();
  });
});

describe("only the boxes near the screen are drawn", () => {
  const fixture = mapSandboxFixture("fiftyTiles");
  const props = { steps: [...fixture.steps], groups: [...fixture.groups], files: [...fixture.files], making: fixture.making, results: fixture.results, mode: "reader" as const };
  const stored = startFromBuild(props.steps, props.groups, props.making, props.results);
  const tiles = () => document.querySelectorAll('[data-testid="map-tile"]').length;
  const far = () => document.querySelectorAll('[data-testid="map-box"][data-far]').length;

  it("draws the tiles of the boxes in view and a screen either side, and the rest as empty rectangles of their size", () => {
    const { rerender } = render(<MapCanvas layout={stored} {...props} view={{ top: 0, height: 800 }} />);
    const atTop = tiles();
    expect(atTop).toBeGreaterThan(0);
    expect(atTop).toBeLessThan(50);
    const empty = [...document.querySelectorAll<HTMLElement>('[data-testid="map-box"][data-far]')];
    expect(empty.length).toBeGreaterThan(0);
    expect(empty.every((el) => el.querySelector('[data-testid="map-tile"]') === null && parseFloat(el.style.height) > 0 && parseFloat(el.style.width) > 0)).toBe(true);
    // Every box is still in the page, drawn or not, so the list of boxes is whole.
    expect(document.querySelectorAll('[data-testid="map-box"]').length).toBe(boxes(stored).length);
    expect(far() + document.querySelectorAll('[data-testid="map-box"]:not([data-far])').length).toBe(boxes(stored).length);

    // Scrolled far down: other tiles are drawn, and the top's are not.
    const first = document.querySelector('[data-testid="map-tile"]')?.getAttribute("data-tile-id");
    rerender(<MapCanvas layout={stored} {...props} view={{ top: 6000, height: 800 }} />);
    expect(tiles()).toBeGreaterThan(0);
    expect(tiles()).toBeLessThan(50);
    expect(document.querySelector(`[data-testid="map-tile"][data-tile-id="${first}"]`)).toBeNull();
  });

  it("draws every tile of a small map, and of a big one when asked not to cull", () => {
    const small = mapSandboxFixture("supportInbox");
    const smallStored = startFromBuild([...small.steps], [...small.groups], small.making, small.results);
    render(<MapCanvas layout={smallStored} steps={[...small.steps]} groups={[...small.groups]} files={[...small.files]} making={small.making} results={small.results} mode="reader" view={{ top: 0, height: 100 }} />);
    expect(far()).toBe(0);
    cleanup();
    render(<MapCanvas layout={stored} {...props} cull={false} view={{ top: 0, height: 100 }} />);
    expect(far()).toBe(0);
    expect(tiles()).toBe(50);
  });

  it("measures only the boxes it draws: the measuring layer holds far fewer tiles than the build", () => {
    render(<MapCanvas layout={stored} {...props} view={{ top: 0, height: 800 }} />);
    const measuring = document.querySelectorAll('[data-testid="map-measure"] [data-measure-tile]').length;
    expect(measuring).toBeGreaterThan(0);
    expect(measuring).toBeLessThan(50);
    expect(measuring).toBeLessThanOrEqual(tiles() + 12);
  });

  it("a selected box stays drawn wherever the view is", () => {
    const last = boxes(stored)[boxes(stored).length - 1];
    render(<MapCanvas layout={stored} {...props} mode="maker" onSelect={() => undefined} selected={[last.id]} view={{ top: 0, height: 800 }} />);
    const el = document.querySelector(`[data-testid="map-box"][data-box-id="${last.id}"]`);
    expect(el?.hasAttribute("data-far")).toBe(false);
  });
});
