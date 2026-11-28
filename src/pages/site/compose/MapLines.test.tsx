// MS-11 Part 4 — lines and two-way arrows in the editor, on the support inbox: a line selected by its hit stroke, hidden,
// counted and shown again (in the editor and under a reader's map); L and Enter from a tile; a middle segment moved to
// another gutter and reset; two-way arrows drawn with the tool (1 and 4 added; 4 and 5, 3 and 4 refused; Slide when S2 is
// lower, one undo step); the suggestion, once, and dismissed; an arrow a move leaves out of level, listed with Fix.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mapSandboxFixture } from "@/dev/fixtures/mapSandbox";
import { geometryOf } from "@/lib/build/mapGeometry";
import { insertNode, type MapLayout } from "@/lib/build/mapLayout";
import { gutterChoices, mapLinks, MAP_LINES_COPY } from "@/lib/build/mapLines";
import { isLevel, MAP_ORDER_COPY, orderFacts, tileOptionsOf } from "@/lib/build/mapOrder";
import { box, inbox, layout, split } from "@/lib/build/mapSandboxTestSupport";

import { BuildAnnouncer } from "./BuildAnnouncer";
import { MapCanvas } from "./MapCanvas";
import { MapEditor, useMapEditorFor } from "./MapEditor";
import { MAP_LINE_TOOLS_COPY } from "./MapLineTools";
import type { MapEditor as MapEditorState } from "./useMapEditor";

function width(px: number) {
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
  width(1280);
  vi.stubGlobal("PointerEvent", TestPointerEvent);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const fixture = mapSandboxFixture("supportInbox");
const build = { steps: [...fixture.steps], groups: [...fixture.groups], files: [...fixture.files], making: fixture.making, results: fixture.results };
const facts = orderFacts(build.steps, build.groups, build.files, build.results);
const sentenceOf = (id: string) => (mapLinks(build.steps, build.files, inbox(), build.results).find((line) => line.id === id)?.sentences ?? []).join(". ");

/** S2's box starts lower than S1's: a text box sits above it. */
const lower = () =>
  layout(
    split("m-root", "across", [
      split("m-left", "down", [box("m-note-a", [], { title: "Classify first" }), box("m-s1", ["p1", "f2", "p3"])]),
      split("m-right", "down", [box("m-note-b", [], { title: "Rules" }), box("m-s2", ["p4", "c5", "k6"])], [80, 0]),
    ]),
  );

function draw(stored: MapLayout | null = null) {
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
    get editor() {
      return held.editor;
    },
    get layout() {
      return held.editor.layout;
    },
    slot(id: string) {
      return held.editor.geometry?.tiles[id] as { x: number; y: number; width: number; height: number };
    },
    geometry() {
      return geometryOf(held.editor.layout, held.editor.measure as NonNullable<MapEditorState["measure"]>);
    },
  };
}

type Point = { x: number; y: number };
const hitOf = (id: string) => document.querySelector<SVGElement>(`[data-testid="map-line-hit"][data-line-id="${id}"]`) as SVGElement;
const tileEl = (id: string) => document.querySelector<HTMLElement>(`[data-testid="map-tile"][data-tile-id="${id}"]`) as HTMLElement;
const announced = () => screen.getByTestId("build-announcer").textContent ?? "";
const centre = (rect: { x: number; y: number; width: number; height: number }): Point => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
function press(el: Element, at: Point) {
  fireEvent.pointerDown(el, { clientX: at.x, clientY: at.y, button: 0, pointerId: 1 });
}
function moveTo(at: Point) {
  fireEvent.pointerMove(window, { clientX: at.x, clientY: at.y, pointerId: 1 });
}
function release(at: Point) {
  fireEvent.pointerUp(window, { clientX: at.x, clientY: at.y, pointerId: 1 });
}
async function openMenu(trigger: string, menu: string) {
  if (!screen.queryByTestId(menu)) fireEvent.keyDown(screen.getByTestId(trigger), { key: "Enter" });
  return screen.findByTestId(menu);
}
async function twoWayTool() {
  const on = screen.queryByTestId("map-two-way-tool");
  if (on) return on;
  const menu = await openMenu("map-tool-arrow", "map-arrow-menu");
  fireEvent.click(within(menu).getByTestId("map-tool-two-way"));
  return screen.findByTestId("map-two-way-tool");
}
/** Draw a two-way arrow with the tool from one tile's middle to another's. */
async function drawTwoWay(map: ReturnType<typeof draw>, from: string, to: string) {
  const layer = await twoWayTool();
  press(layer, centre(map.slot(from)));
  moveTo(centre(map.slot(to)));
  release(centre(map.slot(to)));
}

/* ── Part 1: showing and hiding ── */

describe("showing and hiding lines", () => {
  it("a click on a line selects it: its bar says its sentences and hides it; the counter shows it again", async () => {
    const map = draw();
    await waitFor(() => expect(hitOf("p4>p3:uses")).toBeTruthy());
    fireEvent.click(hitOf("p4>p3:uses"));
    expect(screen.getByTestId("map-floating-name").textContent).toBe(sentenceOf("p4>p3:uses"));
    expect(document.querySelector('[data-testid="map-line"][data-line-id="p4>p3:uses"]')?.getAttribute("data-selected")).toBe("true");
    expect(screen.queryByTestId("map-hidden-counter")).toBeNull();

    fireEvent.click(screen.getByTestId("map-line-hide"));
    expect(map.layout.hiddenLinks).toEqual(["p4>p3:uses"]);
    expect(document.querySelector('[data-testid="map-line"][data-line-id="p4>p3:uses"]')).toBeNull();
    expect(screen.queryByTestId("map-floating-bar")).toBeNull();
    expect(screen.getByTestId("map-hidden-counter").textContent).toBe("1 link hidden");

    const list = await openMenu("map-hidden-counter", "map-hidden-list");
    fireEvent.click(within(list).getByTestId("map-hidden-show"));
    expect(map.layout.hiddenLinks).toEqual([]);
    expect(screen.queryByTestId("map-hidden-counter")).toBeNull();
    expect(document.querySelector('[data-testid="map-line"][data-line-id="p4>p3:uses"]')).toBeTruthy();
  });

  it("Show all shows every hidden line, and the counter counts them", async () => {
    const map = draw(inbox({ hiddenLinks: ["p4>p3:uses", "p3>a7:uses"] }));
    await waitFor(() => expect(screen.getByTestId("map-hidden-counter").textContent).toBe("2 links hidden"));
    const list = await openMenu("map-hidden-counter", "map-hidden-list");
    expect(within(list).getAllByTestId("map-hidden-show")).toHaveLength(2);
    fireEvent.click(within(list).getByTestId("map-hidden-show-all"));
    expect(map.layout.hiddenLinks).toEqual([]);
    act(() => map.editor.undo());
    expect(map.layout.hiddenLinks).toEqual(["p4>p3:uses", "p3>a7:uses"]);
  });

  it("a reader never sees a hidden line, and reads the same counter under the map", () => {
    render(<MapCanvas layout={inbox({ hiddenLinks: ["p4>p3:uses", "p3>a7:uses"] })} {...build} mode="reader" />);
    expect(document.querySelector('[data-line-id="p4>p3:uses"]')).toBeNull();
    expect(document.querySelector('[data-testid="map-line-hit"]')).toBeNull();
    expect(screen.getByTestId("map-hidden-counter").textContent).toBe(MAP_LINES_COPY.hiddenCounter(2));
    cleanup();
    render(<MapCanvas layout={inbox()} {...build} mode="reader" />);
    expect(screen.queryByTestId("map-hidden-counter")).toBeNull();
  });

  it("with a tile selected, L points at each of its lines in turn and Enter selects one", async () => {
    const map = draw(inbox());
    await waitFor(() => expect(tileEl("p3")).toBeTruthy());
    act(() => map.editor.select("p3"));
    fireEvent.keyDown(tileEl("p3"), { key: "l" });
    await waitFor(() => expect(announced()).toContain("Line 1 of"));
    const first = document.querySelector('[data-testid="map-line"][data-selected]')?.getAttribute("data-line-id");
    expect(first).toBeTruthy();
    fireEvent.keyDown(tileEl("p3"), { key: "l" });
    await waitFor(() => expect(announced()).toContain("Line 2 of"));
    const second = document.querySelector('[data-testid="map-line"][data-selected]')?.getAttribute("data-line-id");
    expect(second).not.toBe(first);
    fireEvent.keyDown(tileEl("p3"), { key: "Enter" });
    expect(map.editor.selected).toEqual([]);
    expect(screen.getByTestId("map-floating-name").textContent).toBe(sentenceOf(second as string));
    fireEvent.keyDown(screen.getByTestId("map-canvas-column"), { key: "Escape" });
    expect(screen.queryByTestId("map-floating-bar")).toBeNull();
  });
});

/* ── Part 2: the middle segment ── */

describe("moving a line's middle segment", () => {
  it("a drag shows the gutters it could take; a drop on one stores it, and Reset removes it", async () => {
    const map = draw(inbox());
    await waitFor(() => expect(hitOf("p3>a7:uses")).toBeTruthy());
    const line = mapLinks(build.steps, build.files, map.layout, build.results).find((each) => each.id === "p3>a7:uses");
    const geometry = map.editor.geometry as NonNullable<MapEditorState["geometry"]>;
    const [gutter] = gutterChoices(geometry, line as NonNullable<typeof line>, map.layout);
    expect(gutter).toBeDefined();
    fireEvent.click(hitOf("p3>a7:uses"));
    expect(screen.queryByTestId("map-line-reset")).toBeNull();
    const handle = screen.getByTestId("map-line-middle");
    press(handle, { x: 0, y: 0 });
    expect(screen.getAllByTestId("map-gutter-choice").map((el) => Number(el.dataset.gutter))).toContain(gutter);
    const target = centre(geometry.gutters[gutter]);
    moveTo(target);
    expect(document.querySelector(`[data-testid="map-gutter-choice"][data-gutter="${gutter}"]`)?.getAttribute("data-over")).toBe("true");
    release(target);
    expect(map.layout.linkGutters).toEqual({ "p3>a7:uses": gutter });
    expect(screen.queryByTestId("map-gutter-choice")).toBeNull();
    // Every segment of the drawn line is still at a right angle.
    const points = (document.querySelector('[data-testid="map-line"][data-line-id="p3>a7:uses"]')?.getAttribute("points") ?? "").split(" ").map((pair) => pair.split(",").map(Number));
    points.slice(1).forEach(([x, y], at) => expect(Math.abs(x - points[at][0]) < 0.01 || Math.abs(y - points[at][1]) < 0.01).toBe(true));

    fireEvent.click(screen.getByTestId("map-line-reset"));
    expect(map.layout.linkGutters).toEqual({});
  });
});

/* ── Part 3: two-way arrows ── */

describe("two-way arrows", () => {
  it("1 and 4 are added when level, with the description on both ends; the arrow selected offers Remove", async () => {
    const map = draw(inbox());
    await waitFor(() => expect(map.slot("p1")).toBeTruthy());
    await drawTwoWay(map, "p1", "p4");
    expect(map.layout.twoWay).toEqual([{ a: { tile: "p1" }, b: { tile: "p4" } }]);
    expect(screen.getByTestId("map-tool-arrow").getAttribute("aria-pressed")).toBe("true");
    const arrow = screen.getByTestId("map-two-way");
    expect(arrow.getAttribute("y1")).toBe(arrow.getAttribute("y2"));
    expect(arrow.getAttribute("stroke-width")).toBe("1.6");
    expect(tileEl("p1").textContent).toContain("Happens at the same time as Prompt 4");
    expect(tileEl("p4").textContent).toContain("Happens at the same time as Prompt 1");

    fireEvent.click(screen.getByTestId("map-tool-select"));
    expect(screen.queryByTestId("map-two-way-tool")).toBeNull();
    fireEvent.click(hitOf("two-way:0"));
    fireEvent.click(screen.getByTestId("map-two-way-remove"));
    expect(map.layout.twoWay).toEqual([]);
  });

  it("4 and 5, and 3 and 4, are refused with the reason, and nothing is added", async () => {
    const map = draw(inbox());
    await waitFor(() => expect(map.slot("p4")).toBeTruthy());
    const layer = await twoWayTool();
    press(layer, centre(map.slot("p4")));
    moveTo(centre(map.slot("c5")));
    expect(document.querySelector('[data-testid="map-two-way-end-refused"][data-end="c5"]')?.getAttribute("title")).toBe(MAP_ORDER_COPY.inSequence);
    expect(document.querySelector('[data-testid="map-two-way-end"][data-end="p1"]')).toBeTruthy();
    expect(screen.getByTestId("map-refusal").textContent).toBe(MAP_ORDER_COPY.inSequence);
    release(centre(map.slot("c5")));
    await drawTwoWay(map, "p3", "p4");
    expect(screen.getByTestId("map-refusal").textContent).toBe(MAP_ORDER_COPY.inSequence);
    expect(map.layout.twoWay).toEqual([]);
  });

  it("when S2 is lower, Slide makes 1 and 4 level and adds the arrow in one undo step", async () => {
    const start = lower();
    const map = draw(start);
    await waitFor(() => expect(map.slot("p1")).toBeTruthy());
    expect(isLevel(map.geometry(), { tile: "p1" }, { tile: "p4" })).toBe(false);
    await drawTwoWay(map, "p1", "p4");
    expect(map.layout.twoWay).toEqual([]);
    expect(map.editor.selected).toEqual(["p1"]);
    expect(screen.getByTestId("map-preview-note").textContent).toBe(MAP_LINE_TOOLS_COPY.slideAsk("Prompt 1", "Prompt 4"));
    fireEvent.click(screen.getByTestId("map-two-way-slide"));
    expect(map.layout.twoWay).toEqual([{ a: { tile: "p1" }, b: { tile: "p4" } }]);
    expect(isLevel(map.geometry(), { tile: "p1" }, { tile: "p4" })).toBe(true);
    act(() => map.editor.undo());
    expect(map.layout).toEqual(start);
  });

  it("Cancel adds nothing", async () => {
    const start = lower();
    const map = draw(start);
    await waitFor(() => expect(map.slot("p1")).toBeTruthy());
    await drawTwoWay(map, "p1", "p4");
    fireEvent.click(screen.getByTestId("map-two-way-cancel"));
    expect(map.layout).toEqual(start);
    expect(screen.queryByTestId("map-preview-note")).toBeNull();
  });

  it("by keyboard: with Two-way on, A on one tile and A on another adds the arrow", async () => {
    const map = draw(inbox());
    await waitFor(() => expect(tileEl("p1")).toBeTruthy());
    await twoWayTool();
    fireEvent.keyDown(tileEl("p1"), { key: "a" });
    await waitFor(() => expect(announced()).toBe(MAP_LINE_TOOLS_COPY.firstEnd("Prompt 1")));
    fireEvent.keyDown(tileEl("p4"), { key: "a" });
    expect(map.layout.twoWay).toEqual([{ a: { tile: "p1" }, b: { tile: "p4" } }]);
    fireEvent.keyDown(screen.getByTestId("map-canvas-column"), { key: "Escape" });
    expect(screen.queryByTestId("map-two-way-tool")).toBeNull();
  });

  it("suggests one arrow where two sessions ran side by side, once; Dismiss is remembered", async () => {
    const map = draw();
    const suggestion = await screen.findByTestId("map-two-way-suggestion");
    expect(screen.getAllByTestId("map-two-way-suggestion")).toHaveLength(1);
    expect(suggestion.textContent).toContain(MAP_LINE_TOOLS_COPY.suggest("Session 1", "Session 2"));
    fireEvent.click(screen.getByTestId("map-two-way-suggestion-dismiss"));
    expect(map.layout.twoWayDismissed).toEqual(["typed-s1|typed-s2"]);
    expect(screen.queryByTestId("map-two-way-suggestion")).toBeNull();
    cleanup();
    draw(map.layout);
    await waitFor(() => expect(screen.getByTestId("map-canvas")).toBeTruthy());
    expect(screen.queryByTestId("map-two-way-suggestion")).toBeNull();
  });

  it("the suggestion's Add adds the arrow, and then it is gone", async () => {
    const map = draw();
    await screen.findByTestId("map-two-way-suggestion");
    fireEvent.click(screen.getByTestId("map-two-way-suggestion-add"));
    expect(map.layout.twoWay).toEqual([{ a: { tile: "p1" }, b: { tile: "p4" } }]);
    expect(screen.queryByTestId("map-two-way-suggestion")).toBeNull();
  });

  it("moving a box so an arrow is no longer level lists it with Fix, which slides it level again", async () => {
    const map = draw(inbox({ twoWay: [{ a: { tile: "p1" }, b: { tile: "p4" } }] }));
    await waitFor(() => expect(map.editor.geometry).toBeTruthy());
    expect(screen.queryByTestId("map-problems")).toBeNull();
    act(() => {
      map.editor.apply(insertNode(map.layout, "m-s1", "m-s2", "bottom", tileOptionsOf(facts)), "S1 moved below S2.");
    });
    await waitFor(() => expect(screen.getByTestId("map-problems").textContent).toContain(`Prompt 1 and Prompt 4 have a two-way arrow. ${MAP_ORDER_COPY.notLevel}`));
    expect(screen.getByTestId("map-problems").textContent).not.toContain("The build changed");
    expect(map.layout.twoWay).toHaveLength(1);
    fireEvent.click(screen.getByTestId("map-fix"));
    expect(map.layout.twoWay).toEqual([{ a: { tile: "p1" }, b: { tile: "p4" } }]);
    expect(isLevel(map.geometry(), { tile: "p1" }, { tile: "p4" })).toBe(true);
    await waitFor(() => expect(screen.queryByTestId("map-problems")).toBeNull());
  });
});
