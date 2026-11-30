// MS-07 Part 6, MS-07b — the shaping tools in the editor, on the support inbox and the 50-tile build: each happy path is
// one undo step, each refusal says why and changes nothing, previews are drawn in place of the layout and cleared, only
// widths have controls and Add space below is the one height, the bar holds only what can act, and every layout a tool
// leaves passes the stored shape's check and the build's order.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mapSandboxFixture, type MapSandboxName } from "@/dev/fixtures/mapSandbox";
import { geometryOf, MAP_GRID, minBoxWidth, type SharedEdge } from "@/lib/build/mapGeometry";
import { MAP_VIEW } from "@/lib/build/mapView";
import { boxes, MAP_LAYOUT_COPY, mapLayoutRefusal, nodeById, type MapLayout, type MapSplit } from "@/lib/build/mapLayout";
import { orderFacts, orderRefusal } from "@/lib/build/mapOrder";

import { BuildAnnouncer } from "./BuildAnnouncer";
import { MapEditor, useMapEditorFor } from "./MapEditor";
import { MAP_SHAPING_COPY } from "./mapShaping";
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

/* ── the editor on a fixture, with its state in reach ── */

/** The editor last drawn, for the checks that read what is on screen. */
let shown: { editor: MapEditorState } = { editor: null as unknown as MapEditorState };
/** Whether a tool's result is drawn in place of the layout. */
const previewOn = () => shown.editor.preview !== null;
/** One layout on screen: every box and tile id appears in the canvas exactly once, and they are the drawn layout's. */
function oneLayout() {
  const canvas = screen.getByTestId("map-canvas");
  const ids = (testId: string, attribute: string) => [...canvas.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`)].map((el) => el.getAttribute(attribute) as string);
  const drawn = shown.editor.preview ?? shown.editor.layout;
  const boxIds = ids("map-box", "data-box-id");
  const tileIds = ids("map-tile", "data-tile-id");
  // Nothing else in the canvas draws a box: no second layer.
  expect(canvas.querySelectorAll("[data-box-id]")).toHaveLength(boxIds.length);
  expect(new Set(boxIds).size).toBe(boxIds.length);
  expect(new Set(tileIds).size).toBe(tileIds.length);
  expect([...boxIds].sort()).toEqual(boxes(drawn).map((box) => box.id).sort());
  // MS-13: a big map draws the tiles of the boxes near the screen only; the boxes far away are empty rectangles. Every tile
  // drawn is the drawn layout's, and a map that small draws them all.
  const all = boxes(drawn).flatMap((box) => box.tiles).sort();
  if (all.length > MAP_VIEW.minimapOver) expect(all).toEqual(expect.arrayContaining(tileIds));
  else expect([...tileIds].sort()).toEqual(all);
}

function draw(name: MapSandboxName = "supportInbox") {
  const fixture = mapSandboxFixture(name);
  const build = { steps: [...fixture.steps], groups: [...fixture.groups], files: [...fixture.files], making: fixture.making, results: fixture.results };
  const facts = orderFacts(build.steps, build.groups, build.files, build.results);
  const save = vi.fn((_layout: MapLayout) => Promise.resolve({}));
  const held: { editor: MapEditorState } = { editor: null as unknown as MapEditorState };
  function Harness() {
    const editor = useMapEditorFor({ ...build, stored: null, save });
    held.editor = editor;
    return <MapEditor editor={editor} {...build} />;
  }
  render(
    <BuildAnnouncer>
      <Harness />
    </BuildAnnouncer>,
  );
  shown = held;
  const start = held.editor.layout;
  return {
    save,
    facts,
    start,
    get editor() {
      return held.editor;
    },
    get layout() {
      return held.editor.layout;
    },
    /** The layout passes the stored shape's check and reads in build order. */
    sound() {
      const { layout, measure } = held.editor;
      expect(mapLayoutRefusal(layout)).toBeNull();
      expect(orderRefusal(layout, geometryOf(layout, measure as NonNullable<typeof measure>), facts)).toBeNull();
    },
    /** The step just taken is exactly one: one undo brings back `before` and leaves nothing to undo. */
    oneStep(before: MapLayout) {
      expect(held.editor.canUndo).toBe(true);
      act(() => held.editor.undo());
      expect(held.editor.layout).toEqual(before);
      act(() => held.editor.redo());
    },
  };
}

const boxEl = (id: string) => document.querySelector<HTMLElement>(`[data-testid="map-box"][data-box-id="${id}"]`) as HTMLElement;
const select = (id: string, add = false) => fireEvent.click(boxEl(id), { shiftKey: add });
const column = () => screen.getByTestId("map-canvas-column");
const press = (key: string, init: Partial<KeyboardEventInit> = {}) => fireEvent.keyDown(document.activeElement && column().contains(document.activeElement) ? document.activeElement : column(), { key, ...init });
const refusal = () => screen.queryByTestId("map-refusal")?.textContent ?? null;
const edgeEl = (split: string, index: number) => screen.getAllByTestId("map-edge").find((el) => el.dataset.split === split && el.dataset.index === String(index)) as HTMLElement;
const edgeOf = (state: MapEditorState, split: string, index: number) => state.geometry?.edges.find((edge) => edge.splitId === split && edge.index === index) as SharedEdge;
const sizesOf = (layout: MapLayout, id: string) => (nodeById(layout, id) as MapSplit).sizes;
const S1 = "m-box-typed-s1";
const S2 = "m-box-typed-s2";
const ROW = "m-ws-a-row-0";

async function openSplit(choice: "across" | "down") {
  press("s");
  const item = await screen.findByTestId(choice === "across" ? "map-split-across" : "map-split-down");
  fireEvent.click(item);
}

/** The bar's buttons, by test id, in order: what is on it, and nothing disabled. */
function barButtons(): string[] {
  const bar = screen.getByTestId("map-floating-bar");
  const buttons = [...bar.querySelectorAll<HTMLElement>("button")];
  for (const button of buttons) {
    expect(button.getAttribute("aria-disabled")).toBeNull();
    expect(button.hasAttribute("disabled")).toBe(false);
  }
  return buttons.map((button) => button.dataset.testid as string);
}
/** A control in the bar's ··· menu, opening it first. */
async function more(testId: string): Promise<HTMLElement> {
  if (!screen.queryByTestId("map-more-menu")) fireEvent.keyDown(screen.getByTestId("map-more"), { key: "Enter" });
  return screen.findByTestId(testId);
}
/** The ··· menu's controls, by test id, in order. */
/** MS-12: every box's ··· menu ends with Copy style, Paste style and Collapse (the style choices are radio items). */
const STYLE_ITEMS = ["map-copy-style", "map-paste-style", "map-collapse"];
async function moreItems(): Promise<string[]> {
  if (!screen.queryByTestId("map-more-menu")) fireEvent.keyDown(screen.getByTestId("map-more"), { key: "Enter" });
  const menu = await screen.findByTestId("map-more-menu");
  return [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')].map((item) => item.dataset.testid as string);
}
/** A ··· control's reason: shown as its accessible description when it can't act, else null. */
async function why(testId: string): Promise<string | null> {
  const item = await more(testId);
  if (item.getAttribute("aria-disabled") !== "true") return null;
  const reason = document.getElementById(item.getAttribute("aria-describedby") as string)?.textContent ?? "";
  expect(item).toHaveAccessibleDescription(reason);
  return reason;
}
/** Close the ··· menu, and let its focus settle back on its button. */
async function closeMore() {
  const menu = screen.queryByTestId("map-more-menu");
  if (menu) fireEvent.keyDown(menu, { key: "Escape" });
  await act(() => new Promise((done) => setTimeout(done, 0)));
}

/* ── Part 1: Split ── */

describe("Split", () => {
  it("S opens Side by side and Top and bottom; the cut shows at the middle with a preview; Enter splits, one undo step", async () => {
    const map = draw();
    const before = map.layout;
    act(() => boxEl(S2).focus());
    await openSplit("across");
    const rect = map.editor.geometry?.nodes[S2] as NonNullable<MapEditorState["geometry"]>["nodes"][string];
    const cut = Number(screen.getByTestId("map-split-cut").dataset.cut);
    expect(Math.abs(cut - (rect.x + rect.width / 2))).toBeLessThan(MAP_GRID.snap + 1);
    expect(previewOn()).toBe(true);
    expect(screen.getAllByTestId("map-box").length).toBe(boxes(before).length + 1);
    oneLayout();
    expect(map.layout).toBe(before);
    press("Enter");
    expect(boxes(map.layout).length).toBe(boxes(before).length + 1);
    // The new half is empty, selected, and shows the maker where its tiles come from.
    const fresh = boxes(map.layout).find((box) => !boxes(before).some((was) => was.id === box.id));
    expect(fresh?.tiles).toEqual([]);
    expect(map.editor.selected).toEqual([fresh?.id]);
    expect(within(boxEl(fresh?.id as string)).getByTestId("map-empty-hint")).toHaveTextContent("Drop tiles from Session 2 here");
    expect(previewOn()).toBe(false);
    map.sound();
    map.oneStep(before);
  });

  it("the line under a new half is the maker's: never saved", async () => {
    const map = draw();
    select(S2);
    await openSplit("across");
    press("Enter");
    await waitFor(() => expect(map.save).toHaveBeenCalled());
    expect(JSON.stringify(map.save.mock.calls.at(-1)?.[0])).not.toContain("Drop tiles");
  });

  it("dragging the cut moves it and snaps; a click splits there", async () => {
    const map = draw();
    select(S2);
    await openSplit("across");
    const area = screen.getByTestId("map-split-area");
    const rect = map.editor.geometry?.nodes[S2] as { x: number; width: number };
    const line = (map.editor.geometry?.columnLines ?? []).filter((_, at) => at % 2 === 1).find((x) => x > rect.x + 200 && x < rect.x + rect.width - 200) as number;
    fireEvent.pointerDown(area, { clientX: rect.x + 40, clientY: 50, pointerId: 1 });
    // Pointer at the gutter's middle, 3px off a grid column's edge: the cut snaps onto it.
    fireEvent.pointerMove(area, { clientX: line + 3 + MAP_GRID.gutter / 2, clientY: 50, pointerId: 1 });
    fireEvent.pointerUp(area, { pointerId: 1 });
    expect(screen.getByTestId("map-snap-guide")).toBeTruthy();
    expect(Number(screen.getByTestId("map-split-cut").dataset.cut)).toBe(Math.round(line + MAP_GRID.gutter / 2));
    const before = map.layout;
    fireEvent.pointerDown(area, { clientX: 10, clientY: 50, pointerId: 1 });
    fireEvent.pointerUp(area, { pointerId: 1 });
    const left = map.editor.geometry?.nodes[S2] as { x: number; width: number };
    expect(left.x + left.width).toBe(line);
    map.sound();
    map.oneStep(before);
  });

  it("the arrows step the cut; Escape cancels and changes nothing", async () => {
    const map = draw();
    const before = map.layout;
    select(S2);
    await openSplit("across");
    const first = Number(screen.getByTestId("map-split-cut").dataset.cut);
    press("ArrowRight");
    expect(Number(screen.getByTestId("map-split-cut").dataset.cut)).toBeGreaterThan(first);
    press("Escape");
    expect(screen.queryByTestId("map-split-cut")).toBeNull();
    expect(previewOn()).toBe(false);
    expect(map.layout).toBe(before);
    expect(map.editor.selected).toEqual([S2]);
  });

  it("Top and bottom splits at once: the contents stay in the first half, the new half below, and no height is stored", async () => {
    const map = draw();
    const before = map.layout;
    select(S2);
    await openSplit("down");
    expect(screen.queryByTestId("map-split-cut")).toBeNull();
    const kept = nodeById(map.layout, S2);
    expect(kept?.kind === "box" && kept.tiles).toEqual(["p4", "c5", "k6"]);
    const fresh = map.editor.selected[0];
    expect(fresh).not.toBe(S2);
    expect(boxes(map.layout)).toHaveLength(boxes(before).length + 1);
    expect(map.editor.geometry?.nodes[fresh].y).toBeGreaterThan((map.editor.geometry?.nodes[S2] as { y: number }).y);
    // The new half is as tall as its contents, its line for the maker included: nothing is cut off.
    const head = screen.getAllByTestId("map-empty-hint").length;
    expect(head).toBe(1);
    expect(map.editor.geometry?.nodes[fresh].height).toBeGreaterThanOrEqual(2 * MAP_GRID.padding + 20 + 40);
    // Every column's entries are still 0: the split stored no height.
    const columns = (node: MapLayout["root"]): MapSplit[] => (node.kind === "split" ? [...(node.dir === "down" ? [node] : []), ...node.children.flatMap(columns)] : node.kind === "region" ? columns(node.child) : []);
    expect(columns(map.layout.root).flatMap((each) => each.sizes).every((size) => size === 0)).toBe(true);
    map.sound();
    map.oneStep(before);
  });

  it("refuses a box too narrow to split, with the px it needs, and changes nothing", async () => {
    const map = draw();
    select(S2);
    await openSplit("across");
    press("Enter");
    const half = map.editor.selected[0];
    const before = map.layout;
    const rect = map.editor.geometry?.nodes[half] as { width: number };
    const needs = Math.ceil(2 * minBoxWidth(map.layout.width) + MAP_GRID.gutter - rect.width);
    await openSplit("across");
    expect(refusal()).toBe(MAP_SHAPING_COPY.needsRoom(needs));
    expect(screen.queryByTestId("map-split-cut")).toBeNull();
    expect(map.layout).toBe(before);
  });
});

/* ── Part 2: Merge ── */

describe("Merge", () => {
  it("joins two halves of one session back into one box, tiles in build order, as one undo step", async () => {
    const map = draw();
    select(S2);
    await openSplit("across");
    press("Enter");
    const half = map.editor.selected[0];
    const before = map.layout;
    select(S2);
    select(half, true);
    fireEvent.click(screen.getByTestId("map-merge"));
    expect(nodeById(map.layout, half)).toBeNull();
    const merged = nodeById(map.layout, S2);
    expect(merged?.kind === "box" && merged.tiles).toEqual(["p4", "c5", "k6"]);
    map.sound();
    map.oneStep(before);
  });

  it("isn't on the bar for two sessions, or for boxes that don't share an edge", async () => {
    draw();
    select(S1);
    select(S2, true);
    expect(barButtons()).not.toContain("map-merge");
    // S2 split top and bottom twice: its first box and the last new one are a box apart.
    select(S2);
    await openSplit("down");
    const last = shown.editor.selected[0];
    select(S2);
    await openSplit("down");
    select(S2);
    select(last, true);
    expect(barButtons()).not.toContain("map-merge");
  });
});

/* ── Part 3: Shared edge ── */

/** Drag an edge's hit area by `by` px (Alt with `alt`), checking along the way, then let go. */
function drag(el: HTMLElement, edge: SharedEdge, by: number, { alt = false, during }: { alt?: boolean; during?: () => void } = {}) {
  const from = { clientX: edge.x + MAP_GRID.gutter / 2, clientY: (edge.top + edge.bottom) / 2 };
  const to = { ...from, clientX: from.clientX + by };
  fireEvent.pointerDown(el, { ...from, altKey: alt, pointerId: 1 });
  fireEvent.pointerMove(el, { ...to, altKey: alt, pointerId: 1 });
  during?.();
  fireEvent.pointerUp(el, { ...to, pointerId: 1 });
}

describe("Shared edge", () => {
  it("hovering a gutter shows the edge; edges are for the pointer only, and the keyboard way is in each box's description", () => {
    draw();
    const el = edgeEl(ROW, 0);
    expect(el.style.cursor).toBe("col-resize");
    expect(screen.getByTestId("map-shaping-layer").getAttribute("aria-hidden")).toBe("true");
    expect(screen.queryByTestId("map-edge-line")).toBeNull();
    fireEvent.pointerEnter(el);
    expect(screen.getByTestId("map-edge-line").style.width).toBe("2px");
    fireEvent.pointerLeave(el);
    expect(screen.queryByTestId("map-edge-line")).toBeNull();
    expect(boxEl(S1)).toHaveAccessibleDescription(expect.stringContaining(MAP_SHAPING_COPY.resizeKeys));
  });

  it("only widths have edges: no gutter between rows can be dragged", () => {
    const map = draw();
    expect(screen.getAllByTestId("map-edge").every((el) => el.style.cursor === "col-resize")).toBe(true);
    expect(screen.getAllByTestId("map-edge").some((el) => el.dataset.split === "m-root")).toBe(false);
    expect(map.editor.geometry?.edges.every((edge) => edge.axis === "width")).toBe(true);
  });

  it("dragging moves the edge with moveEdge, draws only the result with both widths, snaps to the grid, and is one undo step", () => {
    const map = draw();
    const before = map.layout;
    const edge = edgeOf(map.editor, ROW, 0);
    const line = (map.editor.geometry?.columnLines ?? []).filter((_, at) => at % 2 === 1).find((x) => x > edge.x + 60) as number;
    drag(edgeEl(ROW, 0), edge, line - edge.x + 4, {
      during: () => {
        expect(previewOn()).toBe(true);
        // S1 and S2 trade width across their edge: the readout gives both, and only the result is drawn.
        expect(screen.getByTestId("map-edge-readout").textContent).toMatch(/^\d+ \| \d+$/);
        oneLayout();
        expect(screen.getByTestId("map-snap-guide")).toBeTruthy();
      },
    });
    expect(previewOn()).toBe(false);
    expect(edgeOf(map.editor, ROW, 0).x).toBe(line);
    expect(sizesOf(map.layout, ROW)[0]).toBeGreaterThan(sizesOf(before, ROW)[0]);
    map.sound();
    map.oneStep(before);
  });

  it("Escape during a drag puts the stored layout back; nothing changes", () => {
    const map = draw();
    const before = map.layout;
    const edge = edgeOf(map.editor, ROW, 0);
    const el = edgeEl(ROW, 0);
    const from = { clientX: edge.x + MAP_GRID.gutter / 2, clientY: (edge.top + edge.bottom) / 2 };
    fireEvent.pointerDown(el, { ...from, pointerId: 1 });
    fireEvent.pointerMove(el, { ...from, clientX: from.clientX + 90, pointerId: 1 });
    expect(previewOn()).toBe(true);
    oneLayout();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(previewOn()).toBe(false);
    fireEvent.pointerUp(el, { ...from, clientX: from.clientX + 90, pointerId: 1 });
    expect(map.layout).toBe(before);
    expect(map.editor.canUndo).toBe(false);
  });

  it("Alt drags one box's edge where a single box faces it; otherwise it says so once and moves the shared edge", async () => {
    const map = draw();
    const said = screen.getByTestId("build-announcer");
    drag(edgeEl(ROW, 0), edgeOf(map.editor, ROW, 0), 60, { alt: true, during: () => expect(screen.getByTestId("map-edge-readout").textContent).not.toContain(MAP_SHAPING_COPY.altFallback) });
    expect(sizesOf(map.layout, ROW)[0]).toBeGreaterThan(0.5);
    // S2 split top and bottom: two boxes face S1 across the edge now.
    select(S2);
    await openSplit("down");
    const before = map.layout;
    drag(edgeEl(ROW, 0), edgeOf(map.editor, ROW, 0), -60, { alt: true, during: () => expect(screen.getByTestId("map-edge-readout").textContent).toContain(MAP_SHAPING_COPY.altFallback) });
    await waitFor(() => expect(said).toHaveTextContent(/Edge moved/));
    expect(sizesOf(map.layout, ROW)[0]).toBeLessThan(sizesOf(before, ROW)[0]);
    map.sound();
    map.oneStep(before);
  });

  it("edges in line move together, through frames; Alt moves only the row's own", async () => {
    const map = draw("fiftyTiles");
    const ROW_A = "m-ws-a-row-0";
    const F3 = "m-box-typed-f3";
    // Part A: S1 and S2 side by side, S3 across below. Split S3 with its cut under S1 and S2's edge: they line up.
    const x = edgeOf(map.editor, ROW_A, 0).x;
    select(F3);
    await openSplit("across");
    const area = screen.getByTestId("map-split-area");
    fireEvent.pointerDown(area, { clientX: 100, clientY: 50, pointerId: 1 });
    fireEvent.pointerMove(area, { clientX: x + MAP_GRID.gutter / 2, clientY: 50, pointerId: 1 });
    fireEvent.pointerUp(area, { pointerId: 1 });
    fireEvent.pointerDown(area, { clientX: 100, clientY: 50, pointerId: 1 });
    fireEvent.pointerUp(area, { pointerId: 1 });
    const under = (map.editor.geometry?.edges ?? []).find((edge) => edge.splitId !== ROW_A && Math.abs(edge.x - x) < 1) as SharedEdge;
    expect(under).toBeTruthy();
    // Part B's row lines up below it too, with nothing across the line: hovering one shows all three, dragging moves them.
    fireEvent.pointerEnter(edgeEl(ROW_A, 0));
    expect(screen.getAllByTestId("map-edge-line")).toHaveLength(3);
    fireEvent.pointerLeave(edgeEl(ROW_A, 0));
    const lined = map.layout;
    drag(edgeEl(ROW_A, 0), edgeOf(map.editor, ROW_A, 0), 82);
    const moved = edgeOf(map.editor, ROW_A, 0).x;
    expect(moved).toBeGreaterThan(x + 40);
    expect(edgeOf(map.editor, under.splitId, under.index).x).toBeCloseTo(moved, 0);
    expect(edgeOf(map.editor, "m-ws-b-row-0", 0).x).toBeCloseTo(moved, 0);
    map.sound();
    map.oneStep(lined);
    // With Alt, S1 and S2 face each other along the whole edge: only their row moves.
    act(() => map.editor.undo());
    drag(edgeEl(ROW_A, 0), edgeOf(map.editor, ROW_A, 0), 82, { alt: true });
    expect(edgeOf(map.editor, ROW_A, 0).x).toBeGreaterThan(x + 40);
    expect(edgeOf(map.editor, under.splitId, under.index).x).toBeCloseTo(x, 0);
    map.sound();
  });

  it("edges in line with a box across the line between them are not one edge", () => {
    const map = draw("fiftyTiles");
    // Part A's and Part B's rows line up, but Part A's S3 spans between them.
    expect(Math.abs(edgeOf(map.editor, "m-ws-a-row-0", 0).x - edgeOf(map.editor, "m-ws-b-row-0", 0).x)).toBeLessThan(1);
    fireEvent.pointerEnter(edgeEl("m-ws-a-row-0", 0));
    expect(screen.getAllByTestId("map-edge-line")).toHaveLength(1);
  });

  it("Ctrl or Cmd with → or ← moves the right edge, grows and shrinks the box, one grid step, one undo step each", () => {
    const map = draw();
    select(S1);
    act(() => boxEl(S1).focus());
    const before = map.layout;
    const x = edgeOf(map.editor, ROW, 0).x;
    press("ArrowRight", { ctrlKey: true, metaKey: true });
    const grown = edgeOf(map.editor, ROW, 0).x;
    expect(grown).toBeGreaterThan(x);
    expect((map.editor.geometry?.columnLines ?? []).includes(grown)).toBe(true);
    map.sound();
    map.oneStep(before);
    const wider = map.layout;
    press("ArrowLeft", { ctrlKey: true, metaKey: true });
    expect(edgeOf(map.editor, ROW, 0).x).toBe(x);
    map.oneStep(wider);
  });

  it("with Shift, the left edge; an edge the box hasn't is refused with its reason; ↑ and ↓ change nothing", async () => {
    const map = draw();
    const said = screen.getByTestId("build-announcer");
    select(S2);
    act(() => boxEl(S2).focus());
    const x = edgeOf(map.editor, ROW, 0).x;
    press("ArrowLeft", { ctrlKey: true, metaKey: true, shiftKey: true });
    expect(edgeOf(map.editor, ROW, 0).x).toBeLessThan(x);
    // S2 is the right of its row: no right edge to move. The refusal is shown and said.
    const now = map.layout;
    press("ArrowRight", { ctrlKey: true, metaKey: true });
    expect(refusal()).toBe(MAP_SHAPING_COPY.noEdge("right"));
    await waitFor(() => expect(said).toHaveTextContent(MAP_SHAPING_COPY.noEdge("right")));
    expect(map.layout).toBe(now);
    // Heights come from contents: ↑ and ↓ with Ctrl, with or without Shift, do nothing.
    act(() => map.editor.clearRefusal());
    for (const key of ["ArrowUp", "ArrowDown"]) {
      for (const shiftKey of [false, true]) {
        press(key, { ctrlKey: true, metaKey: true, shiftKey });
        expect(map.layout).toBe(now);
        expect(refusal()).toBeNull();
      }
    }
    expect(sizesOf(map.layout, "m-root")).toEqual([0, 0]);
    map.sound();
  });

  it("a move past the minimum width is refused, never partly done", () => {
    const map = draw();
    select(S2);
    act(() => boxEl(S2).focus());
    let last = map.layout;
    for (let at = 0; at < 12; at += 1) {
      press("ArrowRight", { ctrlKey: true, metaKey: true, shiftKey: true });
      if (map.layout === last) break;
      last = map.layout;
    }
    expect(refusal()).toMatch(/can't be narrower than/);
    expect(map.layout).toBe(last);
    map.sound();
  });
});

/* ── handles ── */

describe("handles", () => {
  const handleOf = (side: string) => screen.getAllByTestId("map-box-handle").find((each) => each.dataset.handle === side) as HTMLElement;

  it("a selected box has handles on its left and right edges only, where they can move; no top, bottom or corner handles", async () => {
    draw();
    select(S1);
    // S1: its right edge faces S2; its left edge is the canvas's.
    expect(screen.getAllByTestId("map-box-handle").map((each) => each.dataset.handle)).toEqual(["right"]);
    expect(screen.getByTestId("map-shaping-layer").getAttribute("aria-hidden")).toBe("true");
    select(S2);
    expect(screen.getAllByTestId("map-box-handle").map((each) => each.dataset.handle)).toEqual(["left"]);
    select("m-box-typed-s3");
    expect(screen.queryAllByTestId("map-box-handle")).toHaveLength(0);
    for (const handle of screen.queryAllByTestId("map-box-handle")) expect(["left", "right"]).toContain(handle.dataset.handle);
  });

  it("a handle drags its edge: the readout gives the two widths beside a box, and one box's width beside a column", async () => {
    const map = draw();
    select(S1);
    const before = map.layout;
    const rect = map.editor.geometry?.nodes[S1] as { x: number; y: number; width: number; height: number };
    const at = { clientX: rect.x + rect.width, clientY: rect.y + rect.height / 2 };
    fireEvent.pointerDown(handleOf("right"), { ...at, pointerId: 1 });
    fireEvent.pointerMove(handleOf("right"), { ...at, clientX: at.clientX + 82, pointerId: 1 });
    expect(screen.getByTestId("map-edge-readout").textContent).toMatch(/^\d+ \| \d+$/);
    expect(previewOn()).toBe(true);
    oneLayout();
    // The handle is drawn where the box's edge is drawn now.
    expect(Number(handleOf("right").dataset.x)).toBeGreaterThan(rect.x + rect.width + 40);
    fireEvent.pointerUp(handleOf("right"), { pointerId: 1 });
    expect(sizesOf(map.layout, ROW)[0]).toBeGreaterThan(0.5);
    map.sound();
    map.oneStep(before);
    act(() => map.editor.undo());
    // S2 in two, top and bottom: S1's right edge faces a column, so the readout is S1's width.
    select(S2);
    await openSplit("down");
    select(S1);
    fireEvent.pointerDown(handleOf("right"), { ...at, pointerId: 1 });
    fireEvent.pointerMove(handleOf("right"), { ...at, clientX: at.clientX + 82, pointerId: 1 });
    const width = Math.round((shown.editor.preview && geometryOf(shown.editor.preview, shown.editor.measure as NonNullable<MapEditorState["measure"]>).nodes[S1].width) || 0);
    expect(screen.getByTestId("map-edge-readout").textContent).toBe(MAP_SHAPING_COPY.width(width));
    fireEvent.pointerUp(handleOf("right"), { pointerId: 1 });
  });
});

/* ── Part 2: Add space below ── */

describe("Add space below", () => {
  it("is the one height: 24 px a press from 0 to 240, in ···, with Remove space from 24; each press one undo step", async () => {
    const map = draw();
    const said = screen.getByTestId("build-announcer");
    select(S1);
    const items = await moreItems();
    expect(items).toContain("map-add-space");
    expect(items).not.toContain("map-remove-space");
    expect((await more("map-add-space")).textContent).toContain(MAP_SHAPING_COPY.space(0));
    const before = map.layout;
    const height = map.editor.geometry?.nodes[S1].height as number;
    fireEvent.click(await more("map-add-space"));
    // S1 sits in Part A's row: the space is the row's entry in the canvas's column.
    expect(sizesOf(map.layout, "m-root")).toEqual([MAP_GRID.gutter, 0]);
    expect(map.editor.geometry?.nodes[S1].height).toBe(height + MAP_GRID.gutter);
    await waitFor(() => expect(said).toHaveTextContent(MAP_SHAPING_COPY.spaced("Box · S1", 24)));
    // The menu stays open, with the space beside the control.
    expect((await more("map-add-space")).textContent).toContain(MAP_SHAPING_COPY.space(24));
    map.oneStep(before);
    for (let at = 1; at < 10; at += 1) fireEvent.click(await more("map-add-space"));
    expect(sizesOf(map.layout, "m-root")[0]).toBe(240);
    const full = map.layout;
    expect(await why("map-add-space")).toBe(MAP_SHAPING_COPY.mostSpace);
    fireEvent.click(await more("map-add-space"));
    expect(map.layout).toBe(full);
    expect(refusal()).toBe(MAP_SHAPING_COPY.mostSpace);
    for (let at = 0; at < 10; at += 1) fireEvent.click(await more("map-remove-space"));
    expect(sizesOf(map.layout, "m-root")[0]).toBe(0);
    // At 0, Remove space isn't offered.
    expect(await moreItems()).not.toContain("map-remove-space");
    map.sound();
  });

  it("a box in a column keeps its own entry there", async () => {
    const map = draw();
    select("m-result-r9");
    fireEvent.click(await more("map-add-space"));
    expect(sizesOf(map.layout, "m-session-typed-s3-col")).toEqual([0, MAP_GRID.gutter]);
    map.sound();
  });
});

/* ── Part 4: Span, Even out, Match width ── */

const F = (n: number) => `m-box-typed-f${n}`;

describe("Span", () => {
  it("stretches a box across its row inside its frame, its row-mates below, as one undo step", async () => {
    const map = draw();
    const before = map.layout;
    select(S2);
    expect(await why("map-span")).toBeNull();
    fireEvent.click(await more("map-span"));
    const s1 = map.editor.geometry?.nodes[S1] as { y: number };
    const s2 = map.editor.geometry?.nodes[S2] as { y: number; width: number };
    expect(s2.y).toBeLessThan(s1.y);
    expect(s2.width).toBeGreaterThan((map.editor.geometry?.width ?? 0) / 2 + 100);
    map.sound();
    map.oneStep(before);
  });

  it("is shown with its reason where the row-mates moving down would break the order, and where the box already spans", async () => {
    const map = draw();
    const before = map.layout;
    select(S1);
    // S2 below S1 would put Prompt 4 after Prompt 3, which uses it.
    const fact = map.facts.facts.find((each) => each.before === "p4" && each.after === "p3");
    expect(await why("map-span")).toBe(fact?.sentence);
    fireEvent.click(await more("map-span"));
    expect(refusal()).toBe(fact?.sentence);
    expect(map.layout).toBe(before);
    await closeMore();
    select("m-result-r9");
    expect(await why("map-span")).toBe(MAP_LAYOUT_COPY.alreadySpans);
  });
});

describe("Even out", () => {
  it("one box evens its whole row; on the bar only when the row isn't even", () => {
    const map = draw("fiftyTiles");
    select(F(1));
    expect(barButtons()).not.toContain("map-even-out");
    act(() => boxEl(F(1)).focus());
    press("ArrowRight", { ctrlKey: true, metaKey: true });
    const before = map.layout;
    expect(barButtons()).toContain("map-even-out");
    fireEvent.click(screen.getByTestId("map-even-out"));
    expect(sizesOf(map.layout, "m-ws-a-row-0")).toEqual([0.5, 0.5]);
    map.sound();
    map.oneStep(before);
  });

  it("is offered for boxes side by side in one split, not for boxes of two, and never for boxes in a column", () => {
    draw("fiftyTiles");
    select(F(1));
    act(() => boxEl(F(1)).focus());
    press("ArrowRight", { ctrlKey: true, metaKey: true });
    select(F(1));
    select(F(2), true);
    expect(barButtons()).toContain("map-even-out");
    select(F(1));
    select(F(4), true);
    expect(barButtons()).not.toContain("map-even-out");
    cleanup();
    draw();
    select("m-box-typed-s3");
    select("m-result-r9", true);
    expect(screen.queryByTestId("map-even-out")).toBeNull();
  });
});

describe("Match width", () => {
  it("gives the boxes the first one's width, from ···, as one undo step; already matching, it says why", async () => {
    const map = draw("fiftyTiles");
    select(F(1));
    select(F(4), true);
    expect(await why("map-match-width")).toBe(MAP_SHAPING_COPY.alreadyMatch);
    await closeMore();
    select(F(1));
    act(() => boxEl(F(1)).focus());
    press("ArrowRight", { ctrlKey: true, metaKey: true });
    const before = map.layout;
    select(F(1));
    select(F(4), true);
    expect(await why("map-match-width")).toBeNull();
    fireEvent.click(await more("map-match-width"));
    const width = (id: string) => map.editor.geometry?.nodes[id].width as number;
    expect(width(F(4))).toBeCloseTo(width(F(1)), 0);
    map.sound();
    map.oneStep(before);
  });

  it("refuses with the box in the way; nothing changes", async () => {
    const map = draw("fiftyTiles");
    // S5 in two halves needs more room than S1's width leaves beside S4.
    select(F(5));
    await openSplit("across");
    press("Enter");
    select(F(1));
    act(() => boxEl(F(1)).focus());
    press("ArrowRight", { ctrlKey: true, metaKey: true });
    press("ArrowRight", { ctrlKey: true, metaKey: true });
    const before = map.layout;
    select(F(1));
    select(F(4), true);
    expect(await why("map-match-width")).toBe(MAP_SHAPING_COPY.inTheWay("Box · S5", Math.ceil(minBoxWidth(map.layout.width))));
    fireEvent.click(await more("map-match-width"));
    expect(map.layout).toBe(before);
  });
});

/* ── Part 4: the bar ── */

describe("the floating bar", () => {
  it("one box: Split, Even out (when its row can be evened), Remove; in ···, Span, Add space below, Remove space", async () => {
    draw("fiftyTiles");
    select(F(1));
    expect(barButtons()).toEqual(["map-split", "map-remove-box", "map-more"]);
    act(() => boxEl(F(1)).focus());
    press("ArrowRight", { ctrlKey: true, metaKey: true });
    expect(barButtons()).toEqual(["map-split", "map-even-out", "map-remove-box", "map-more"]);
    // MS-10 puts a box's title and explanation first (its layout and notes side are radio items, not counted here).
    expect(await moreItems()).toEqual(["map-edit-title", "map-box-explanation-edit", "map-span", "map-add-space", ...STYLE_ITEMS]);
    fireEvent.click(await more("map-add-space"));
    expect(await moreItems()).toEqual(["map-edit-title", "map-box-explanation-edit", "map-span", "map-add-space", "map-remove-space", ...STYLE_ITEMS]);
    expect(screen.getByTestId("map-more")).toHaveAccessibleName("More for Box · S1");
  });

  it("two or more boxes: Merge (only when it can), Even out (only when it can); in ···, Match width", async () => {
    draw();
    select(S2);
    await openSplit("across");
    press("Enter");
    const even = shown.editor.selected[0];
    // Split at the middle, the halves are already even: Even out can't act, so it isn't shown.
    select(S2);
    select(even, true);
    expect(barButtons()).toEqual(["map-merge", "map-more"]);
    expect(await moreItems()).toEqual(["map-match-width", ...STYLE_ITEMS]);
    await closeMore();
    act(() => shown.editor.undo());
    // Cut one grid step right of the middle: now the halves can be evened.
    select(S2);
    act(() => boxEl(S2).focus());
    await openSplit("across");
    press("ArrowRight");
    press("Enter");
    const half = shown.editor.selected[0];
    select(S2);
    select(half, true);
    expect(barButtons()).toEqual(["map-merge", "map-even-out", "map-more"]);
    expect(await moreItems()).toEqual(["map-match-width", ...STYLE_ITEMS]);
    await closeMore();
    // Two sessions: nothing on the bar can act; Match width is in ···.
    select(S1);
    select(S2, true);
    expect(barButtons()).toEqual(["map-more"]);
    select(half, true);
    expect(barButtons()).toEqual(["map-more"]);
    expect(await moreItems()).toEqual(["map-match-width", ...STYLE_ITEMS]);
  });

  it("a region: its S badge or its frame's tab selects it, and the bar names it and offers Open frame", () => {
    const map = draw();
    fireEvent.click(within(boxEl(S1)).getByTestId("map-box-badge"));
    expect(map.editor.selected).toEqual(["m-session-typed-s1"]);
    expect(screen.getByTestId("map-floating-name")).toHaveTextContent("Session 1");
    expect(boxEl(S1).style.boxShadow).toBeTruthy();
    expect(barButtons()).toEqual(["map-open-frame", "map-more"]);
    fireEvent.click(screen.getAllByTestId("map-frame-tab").find((tab) => tab.textContent?.startsWith("Part B")) as HTMLElement);
    expect(map.editor.selected).toEqual(["m-part-ws-b"]);
    expect(screen.getByTestId("map-floating-name")).toHaveTextContent("Part B");
    expect(barButtons()).toEqual(["map-open-frame", "map-more"]);
  });

  it("a tile: its name, its Show checkboxes (MS-10) and its ···, and no shaping tool", () => {
    draw();
    fireEvent.click(within(boxEl(S1)).getAllByTestId("step-card")[0]);
    expect(screen.getByTestId("map-floating-name")).toHaveTextContent("Tile 1");
    expect(barButtons()).toEqual(["map-show-text", "map-more"]);
  });
});

/* ── Part 1: previews ── */

describe("previews", () => {
  it("Span, Even out and Match width draw their result in place of the layout on hover or focus, and leaving puts the layout back; nothing changes", async () => {
    const map = draw("fiftyTiles");
    const before = map.layout;
    select(F(1));
    act(() => boxEl(F(1)).focus());
    press("ArrowRight", { ctrlKey: true, metaKey: true });
    const uneven = map.layout;
    const button = screen.getByTestId("map-even-out");
    fireEvent.mouseEnter(button);
    // Drawn in place, at full strength; the button stays highlighted and the bar says so.
    expect(previewOn()).toBe(true);
    oneLayout();
    expect(button.dataset.previewing).toBe("true");
    expect(screen.getByTestId("map-preview-note")).toHaveTextContent(MAP_SHAPING_COPY.previewNote);
    fireEvent.mouseLeave(button);
    expect(previewOn()).toBe(false);
    expect(screen.queryByTestId("map-preview-note")).toBeNull();
    act(() => button.focus());
    expect(previewOn()).toBe(true);
    act(() => button.blur());
    expect(previewOn()).toBe(false);
    for (const [ids, testId] of [[[F(1)], "map-span"], [[F(1), F(4)], "map-match-width"]] as const) {
      ids.forEach((id, at) => select(id, at > 0));
      const item = await more(testId);
      fireEvent.pointerEnter(item);
      expect(previewOn()).toBe(true);
      oneLayout();
      expect(item.dataset.previewing).toBe("true");
      expect(screen.getByTestId("map-preview-note")).toHaveTextContent(MAP_SHAPING_COPY.previewNote);
      fireEvent.pointerLeave(item);
      expect(previewOn()).toBe(false);
      await closeMore();
    }
    expect(map.layout).toBe(uneven);
    expect(uneven).not.toBe(before);
  });

  it("a control that can't act shows no preview; a new selection clears one", async () => {
    draw();
    select(S1);
    fireEvent.pointerEnter(await more("map-span"));
    expect(previewOn()).toBe(false);
    await closeMore();
    select(S2);
    fireEvent.pointerEnter(await more("map-span"));
    expect(previewOn()).toBe(true);
    select(S1);
    expect(previewOn()).toBe(false);
  });
});

/* ── Part 6: every tool leaves a sound map ── */

describe("after every tool", () => {
  it.each([
    ["supportInbox", { first: S1, second: S2, row: ROW }],
    ["fiftyTiles", { first: F(1), second: F(2), row: "m-ws-a-row-0" }],
  ] as const)("%s: the layout passes mapLayoutRefusal and orderRefusal", async (name, { first, second, row }) => {
    const map = draw(name);
    map.sound();
    let steps = 0;
    const changed = (before: MapLayout) => {
      expect(map.layout).not.toBe(before);
      map.sound();
      steps += 1;
    };
    let before = map.layout;
    // Split side by side, then top and bottom.
    select(second);
    await openSplit("across");
    press("Enter");
    changed(before);
    before = map.layout;
    select(second);
    await openSplit("down");
    changed(before);
    // Merge the side-by-side half back.
    before = map.layout;
    const lower = map.editor.selected[0];
    select(second);
    select(lower, true);
    fireEvent.click(screen.getByTestId("map-merge"));
    changed(before);
    // A shared edge, space below, and the keys.
    before = map.layout;
    drag(edgeEl(row, 0), edgeOf(map.editor, row, 0), 60);
    changed(before);
    before = map.layout;
    select(first);
    fireEvent.click(await more("map-add-space"));
    await closeMore();
    changed(before);
    before = map.layout;
    act(() => boxEl(first).focus());
    press("ArrowLeft", { ctrlKey: true, metaKey: true });
    changed(before);
    before = map.layout;
    press("ArrowLeft", { ctrlKey: true, metaKey: true });
    changed(before);
    // Even out the row, match two boxes, span one.
    before = map.layout;
    select(first);
    fireEvent.click(screen.getByTestId("map-even-out"));
    changed(before);
    // The first box takes the width of the second, now half of its old width.
    before = map.layout;
    select(second);
    select(first, true);
    fireEvent.click(await more("map-match-width"));
    changed(before);
    before = map.layout;
    select(second);
    fireEvent.click(await more("map-span"));
    changed(before);
    expect(steps).toBe(10);
    // Each was one step: ten undos bring back the plain arrangement.
    for (let at = 0; at < steps; at += 1) act(() => map.editor.undo());
    expect(map.layout).toEqual(map.start);
    expect(map.editor.canUndo).toBe(false);
  }, 20000);
});
