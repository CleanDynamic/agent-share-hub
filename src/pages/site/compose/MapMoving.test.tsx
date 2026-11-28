// MS-08 Part 5 — moving boxes and tiles in the editor, on the support inbox: by pointer (only allowed places take the drop, a
// blocked place says why after 600 ms of rest, release applies or puts back), swap, tiles between boxes, a tile from "On the
// map", and by key (pick up, a skipped blocked place said once, drop, undo). While anything is carried, every box and tile id
// is in the DOM once: the lifted copy is hidden from screen readers and carries no id.

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mapSandboxFixture } from "@/dev/fixtures/mapSandbox";
import { geometryOf } from "@/lib/build/mapGeometry";
import { boxes, boxOfTile, mapLayoutRefusal, nodeById, unplaceTile, type MapLayout } from "@/lib/build/mapLayout";
import { orderFacts, orderRefusal, readingOrder } from "@/lib/build/mapOrder";

import { BuildAnnouncer } from "./BuildAnnouncer";
import { MOVE } from "./canvasRecipes";
import { MapEditor, useMapEditorFor } from "./MapEditor";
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

const S1 = "m-box-typed-s1";
const S2 = "m-box-typed-s2";
const S3 = "m-box-typed-s3";
const RESULT = "m-result-r9";

function draw() {
  const fixture = mapSandboxFixture("supportInbox");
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
  const start = held.editor.layout;
  return {
    facts,
    start,
    get editor() {
      return held.editor;
    },
    get layout() {
      return held.editor.layout;
    },
    /** A box's rectangle on the stored layout's canvas (jsdom: the canvas starts at the screen's corner). */
    rect(id: string) {
      return held.editor.geometry?.nodes[id] as { x: number; y: number; width: number; height: number };
    },
    sound() {
      const { layout, measure } = held.editor;
      expect(mapLayoutRefusal(layout)).toBeNull();
      expect(orderRefusal(layout, geometryOf(layout, measure as NonNullable<typeof measure>), facts)).toBeNull();
    },
    /**
     * Every box and tile id in the document exactly once, and they are the drawn layout's. (The List's own card carries its
     * step's `data-tile-id` too, inside the map's tile, as it does in the List: the map's tiles are counted.)
     */
    oneLayout() {
      const drawn = held.editor.preview ?? held.editor.layout;
      const ids = (testId: string, attribute: string) => [...document.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`)].map((el) => el.getAttribute(attribute) as string);
      const boxIds = ids("map-box", "data-box-id");
      const tileIds = ids("map-tile", "data-tile-id");
      expect(document.querySelectorAll("[data-box-id]")).toHaveLength(boxIds.length);
      const copy = screen.queryByTestId("map-lifted");
      if (copy) expect(copy.querySelectorAll("[id], [data-box-id], [data-tile-id], [data-testid]")).toHaveLength(0);
      expect(new Set(boxIds).size).toBe(boxIds.length);
      expect(new Set(tileIds).size).toBe(tileIds.length);
      expect([...boxIds].sort()).toEqual(boxes(drawn).map((box) => box.id).sort());
      expect([...tileIds].sort()).toEqual(boxes(drawn).flatMap((box) => box.tiles).sort());
    },
  };
}

type Map = ReturnType<typeof draw>;
type Point = { x: number; y: number };
const boxEl = (id: string) => document.querySelector<HTMLElement>(`[data-testid="map-box"][data-box-id="${id}"]`) as HTMLElement;
const headOf = (id: string) => boxEl(id).querySelector<HTMLElement>('[data-testid="map-box-head"]') as HTMLElement;
const tileEl = (id: string) => document.querySelector<HTMLElement>(`[data-testid="map-tile"][data-tile-id="${id}"]`) as HTMLElement;
const refusal = () => screen.queryByTestId("map-refusal")?.textContent ?? null;
const announced = () => screen.getByTestId("build-announcer").textContent ?? "";
const middle = (rect: Map["rect"] extends (id: string) => infer R ? R : never): Point => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
const wait = (ms: number) => act(() => new Promise((done) => setTimeout(done, ms)));

function press(el: HTMLElement, at: Point) {
  fireEvent.pointerDown(el, { clientX: at.x, clientY: at.y, button: 0, pointerId: 1 });
}
function moveTo(at: Point) {
  fireEvent.pointerMove(document.body, { clientX: at.x, clientY: at.y, pointerId: 1 });
}
function release() {
  fireEvent.pointerUp(document.body, { pointerId: 1 });
}
/**
 * Press on a box's head and drag to `to`. jsdom lays nothing out, so the box is at the screen's top: a press 12 px down is in
 * its head's band.
 */
function dragBox(map: Map, id: string, to: Point) {
  const rect = map.rect(id);
  press(headOf(id), { x: rect.x + 30, y: 12 });
  moveTo(to);
}

/* ── Part 1 and 2: boxes ── */

describe("dragging a box", () => {
  it("a press that moves less than 4 px lifts nothing", () => {
    const map = draw();
    const rect = map.rect(S2);
    press(headOf(S2), { x: rect.x + 30, y: 12 });
    moveTo({ x: rect.x + 32, y: 13 });
    expect(screen.queryByTestId("map-lifted")).toBeNull();
    release();
    expect(map.layout).toBe(map.start);
  });

  it("S2 beside S1: lifted, the map follows the pointer, release applies it as one step", async () => {
    const map = draw();
    const s1 = map.rect(S1);
    // First a lift that has nowhere to be yet: the box is drawn as nothing where it was, its copy carries no id.
    dragBox(map, S2, { x: map.rect(S2).x + 40, y: map.rect(S2).y + 40 });
    const lifted = screen.getByTestId("map-lifted");
    expect(lifted).toHaveAttribute("aria-hidden", "true");
    expect(lifted.querySelectorAll("[id], [data-box-id], [data-tile-id], [data-testid]")).toHaveLength(0);
    expect(boxEl(S2).style.visibility).toBe("hidden");
    expect(map.editor.preview).toBeNull();
    map.oneLayout();
    // Over S1's left edge: an allowed place, so its result is drawn in place of the layout.
    moveTo({ x: s1.x + 6, y: s1.y + s1.height / 2 });
    expect(map.editor.preview).not.toBeNull();
    expect(screen.getAllByTestId("map-drop-bar").find((bar) => bar.dataset.target)?.dataset.place).toBe(`insert:${S1}:left`);
    expect(boxEl(S2).style.visibility).toBe("");
    map.oneLayout();
    expect(map.layout).toBe(map.start);
    release();
    expect(screen.queryByTestId("map-lifted")).toBeNull();
    expect(map.editor.preview).toBeNull();
    const row = boxes(map.layout).map((box) => box.id);
    expect(row.indexOf(S2)).toBeLessThan(row.indexOf(S1));
    map.sound();
    await waitFor(() => expect(announced()).toBe("Refund rules moved to the left of Classify."));
    // One step.
    act(() => map.editor.undo());
    expect(map.layout).toEqual(map.start);
    expect(map.editor.canUndo).toBe(false);
  });

  it("the target depends on where the pointer is, not the way it came: a sweep across S1 ends left of S1", () => {
    const map = draw();
    const s1 = map.rect(S1);
    const s2 = map.rect(S2);
    dragBox(map, S2, { x: s2.x + 20, y: s1.y + s1.height / 2 });
    // Leftwards in 10 px steps, through the gutter, S1's right edge and its middle (each drawing a different result).
    for (let x = s2.x + 10; x >= s1.x + 6; x -= 10) moveTo({ x, y: s1.y + s1.height / 2 });
    moveTo({ x: s1.x + 6, y: s1.y + s1.height / 2 });
    expect(screen.getAllByTestId("map-drop-bar").find((bar) => bar.dataset.target)?.dataset.place).toBe(`insert:${S1}:left`);
    map.oneLayout();
    release();
    expect(boxes(map.layout).map((box) => box.id).slice(0, 2)).toEqual([S2, S1]);
  });

  it("a press on a tile, or below the head's band, doesn't lift the box", () => {
    const map = draw();
    const rect = map.rect(S2);
    press(boxEl(S2), { x: rect.x + 30, y: rect.height - 4 });
    moveTo({ x: rect.x + 200, y: 300 });
    expect(screen.queryByTestId("map-lifted")).toBeNull();
    release();
    expect(map.layout).toBe(map.start);
  });

  it("only edges near the pointer show a bar, and only allowed ones", () => {
    const map = draw();
    const s1 = map.rect(S1);
    dragBox(map, S2, { x: s1.x + 6, y: s1.y + s1.height / 2 });
    const pointer = { x: s1.x + 6, y: s1.y + s1.height / 2 };
    for (const bar of screen.getAllByTestId("map-drop-bar")) {
      const [, target, side] = (bar.dataset.place as string).split(":");
      expect([S1, S3, RESULT, S2]).toContain(target);
      // Bars for S3 and the Result would be refused: never drawn.
      expect([S3, RESULT]).not.toContain(target);
      expect(side).toBeTruthy();
    }
    expect(screen.getAllByTestId("map-drop-bar").length).toBeGreaterThan(0);
    expect(Math.abs(pointer.x - s1.x)).toBeLessThan(MOVE.reach);
    release();
  });

  it("S1 below S3 is never offered; resting on it dims it and says why after 600 ms; release there changes nothing", async () => {
    const map = draw();
    const s3 = map.rect(S3);
    dragBox(map, S1, { x: s3.x + s3.width / 2, y: s3.y + s3.height - 6 });
    expect(map.editor.preview).toBeNull();
    expect(screen.queryAllByTestId("map-drop-bar").some((bar) => bar.dataset.place === `insert:${S3}:bottom`)).toBe(false);
    expect(screen.getByTestId("map-drop-blocked").dataset.place).toBe(`insert:${S3}:bottom`);
    expect(refusal()).toBeNull();
    await wait(300);
    expect(refusal()).toBeNull();
    await wait(MOVE.rest - 300 + 50);
    expect(refusal()).toBe("Agent 7 uses Prompt 3, so it can't come before it.");
    // Moving on clears it.
    moveTo({ x: s3.x + s3.width / 2, y: s3.y + 40 });
    expect(refusal()).toBeNull();
    moveTo({ x: s3.x + s3.width / 2, y: s3.y + s3.height - 6 });
    release();
    expect(map.layout).toBe(map.start);
    expect(map.editor.canUndo).toBe(false);
    // Never as a message after the drop: the drop says only that nothing moved.
    expect(refusal()).toBeNull();
    await waitFor(() => expect(announced()).toBe("Not moved."));
  });

  it("what is drawn is what a drop would do: from an allowed place onto a blocked one, the map is drawn unchanged and a drop there is not moved", async () => {
    const map = draw();
    const s1 = map.rect(S1);
    dragBox(map, S2, { x: s1.x + 6, y: s1.y + s1.height / 2 });
    expect(map.editor.preview).not.toBeNull();
    // S3's middle: the swap is refused. The last allowed place doesn't carry over.
    moveTo(middle(map.rect(S3)));
    expect(map.editor.preview).toBeNull();
    expect(screen.getByTestId("map-drop-blocked").dataset.place).toBe(`swap:${S3}:`);
    expect(screen.queryAllByTestId("map-drop-bar").some((bar) => bar.dataset.target)).toBe(false);
    map.oneLayout();
    release();
    expect(map.layout).toBe(map.start);
    expect(map.editor.canUndo).toBe(false);
    await waitFor(() => expect(announced()).toBe("Not moved."));
  });

  it("off the canvas there is no place: the map is drawn unchanged and a drop is not moved", async () => {
    const map = draw();
    const s1 = map.rect(S1);
    dragBox(map, S2, { x: s1.x + 6, y: s1.y + s1.height / 2 });
    moveTo({ x: -50, y: -50 });
    expect(map.editor.preview).toBeNull();
    release();
    expect(map.layout).toBe(map.start);
    await waitFor(() => expect(announced()).toBe("Not moved."));
  });

  it("Escape puts it back", () => {
    const map = draw();
    const s1 = map.rect(S1);
    dragBox(map, S2, { x: s1.x + 6, y: s1.y + s1.height / 2 });
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(screen.queryByTestId("map-lifted")).toBeNull();
    expect(map.editor.preview).toBeNull();
    release();
    expect(map.layout).toBe(map.start);
  });
});

describe("swap", () => {
  it("S1 dropped on S2's middle swaps them", async () => {
    const map = draw();
    dragBox(map, S1, middle(map.rect(S2)));
    expect(screen.getByTestId("map-drop-outline").dataset.place).toBe(`swap:${S2}:`);
    map.oneLayout();
    release();
    const row = boxes(map.layout).map((box) => box.id);
    expect(row.slice(0, 2)).toEqual([S2, S1]);
    map.sound();
    await waitFor(() => expect(announced()).toBe("Classify and Refund rules swapped."));
  });

  it("S3 is never offered as a swap target for S1, and resting on it says why", async () => {
    const map = draw();
    dragBox(map, S1, middle(map.rect(S3)));
    expect(screen.queryByTestId("map-drop-outline")).toBeNull();
    expect(screen.getByTestId("map-drop-blocked").dataset.place).toBe(`swap:${S3}:`);
    expect(map.editor.preview).toBeNull();
    await wait(MOVE.rest + 50);
    expect(refusal()).toBe("Agent 7 uses Prompt 3, so it can't come before it.");
    release();
    expect(map.layout).toBe(map.start);
  });
});

/* ── Part 3: tiles ── */

describe("dragging a tile", () => {
  it("tile 5 is never offered S1's box; resting there says it holds another session", async () => {
    const map = draw();
    const s2 = map.rect(S2);
    press(tileEl("c5"), { x: s2.x + 40, y: s2.y + 200 });
    moveTo(middle(map.rect(S1)));
    expect(screen.getByTestId("map-lifted")).toBeTruthy();
    expect(screen.queryByTestId("map-drop-outline")).toBeNull();
    expect(screen.getByTestId("map-drop-blocked").dataset.place).toBe(`into:${S1}:`);
    map.oneLayout();
    await wait(MOVE.rest + 50);
    expect(refusal()).toBe("Code 5 is in Session 2. This box holds Session 1.");
    release();
    expect(map.layout).toBe(map.start);
  });

  it("tile 2 into a new box split beside S1's box lands in build order", async () => {
    const map = draw();
    const s1 = map.rect(S1);
    press(tileEl("f2"), { x: s1.x + 40, y: s1.y + 150 });
    moveTo({ x: s1.x + s1.width - 6, y: s1.y + s1.height / 2 });
    expect(map.editor.preview).not.toBeNull();
    map.oneLayout();
    release();
    const made = boxOfTile(map.layout, "f2");
    expect(made?.id).not.toBe(S1);
    expect(made?.tiles).toEqual(["f2"]);
    expect((nodeById(map.layout, S1) as { tiles: string[] }).tiles).toEqual(["p1", "p3"]);
    map.sound();
    const order = readingOrder(geometryOf(map.layout, map.editor.measure as NonNullable<MapEditorState["measure"]>));
    expect(order.indexOf("p1")).toBeLessThan(order.indexOf("f2"));
    expect(order.indexOf("f2")).toBeLessThan(order.indexOf("p3"));
    await waitFor(() => expect(announced()).toBe("File 2 moved to a new box to the right of Classify."));
  });

  it("the last tile of a box doesn't lift: the press says to remove the box instead", () => {
    const map = draw();
    const result = map.rect(RESULT);
    press(tileEl("r9"), { x: result.x + 40, y: result.y + 40 });
    moveTo({ x: result.x + 60, y: result.y + 60 });
    expect(screen.queryByTestId("map-lifted")).toBeNull();
    expect(refusal()).toBe("Remove the box instead.");
    moveTo({ x: result.x + 90, y: result.y + 90 });
    release();
    expect(map.layout).toBe(map.start);
  });
});

describe("from Sources", () => {
  it("an unplaced tile dropped on the right quarter of a box of its session splits it, the tile in the new half", async () => {
    const map = draw();
    act(() => {
      map.editor.apply(unplaceTile(map.layout, "c5"), "Code 5 taken off the map.");
    });
    const before = map.layout;
    const row = document.querySelector<HTMLElement>('[data-testid="map-source-tile"][data-key="c5"] [data-testid="map-source-row"]') as HTMLElement;
    press(row, { x: -200, y: 100 });
    const s2 = map.rect(S2);
    moveTo({ x: s2.x + s2.width - Math.max(MOVE.zone + 8, s2.width / 8), y: s2.y + s2.height / 2 });
    expect(screen.getByTestId("map-lifted")).toBeTruthy();
    expect(screen.getByTestId("map-drop-outline").dataset.place).toBe(`split:${S2}:right`);
    map.oneLayout();
    release();
    const made = boxOfTile(map.layout, "c5");
    expect(made?.tiles).toEqual(["c5"]);
    expect((nodeById(map.layout, S2) as { tiles: string[] }).tiles).toEqual(["p4", "k6"]);
    map.sound();
    await waitFor(() => expect(announced()).toBe("Code 5 placed in a new box split from the right of Refund rules."));
    act(() => map.editor.undo());
    expect(map.layout).toEqual(before);
  });
});

/* ── Part 4: keyboard ── */

describe("by key", () => {
  const column = () => screen.getByTestId("map-canvas-column");
  const key = (name: string) => fireEvent.keyDown(column(), { key: name });

  it("M picks up; each press says how many places it skipped and the first reason not yet said, then where it landed; Enter drops, one undo", async () => {
    const map = draw();
    fireEvent.click(boxEl(S2));
    expect(map.editor.selected).toEqual([S2]);
    key("m");
    await waitFor(() => expect(announced()).toMatch(/^Refund rules picked up\. 4 places it can go/));
    // Back from the end: the Result's five places, S3's five and S1's bottom edge are blocked. One announcement: the count
    // and the first reason, then where it landed.
    key("ArrowLeft");
    await waitFor(() => expect(announced()).toBe("Skipped 11 places. Prompt 3 uses Prompt 4, so it can't come before it. To the right of Classify. Enter drops it here."));
    expect(map.editor.preview).not.toBeNull();
    map.oneLayout();
    // Forward over the same places: a reason already said isn't repeated, so the first one not yet said is.
    key("ArrowRight");
    await waitFor(() => expect(announced()).toBe("Skipped 11 places. Agent 7 uses Prompt 3, so it can't come before it. No more places that way."));
    key("ArrowRight");
    await waitFor(() => expect(announced()).toBe("Skipped 11 places. The result comes from Agent 7, so it can't come before it. No more places that way."));
    key("ArrowRight");
    await waitFor(() => expect(announced()).toBe("Skipped 11 places. No more places that way."));
    // A press that skips nothing says only where it landed.
    key("ArrowLeft");
    await waitFor(() => expect(announced()).toBe("In Classify's place, swapping the two. Enter drops it here."));
    expect(map.layout).toBe(map.start);
    key("Enter");
    expect(boxes(map.layout).map((box) => box.id).slice(0, 2)).toEqual([S2, S1]);
    expect(map.editor.preview).toBeNull();
    map.sound();
    await waitFor(() => expect(announced()).toBe("Refund rules and Classify swapped."));
    act(() => map.editor.undo());
    expect(map.layout).toEqual(map.start);
    expect(map.editor.canUndo).toBe(false);
  });

  it("Escape puts it back and nothing changes", async () => {
    const map = draw();
    fireEvent.click(boxEl(S2));
    key("m");
    key("ArrowRight");
    expect(map.editor.preview).not.toBeNull();
    key("Escape");
    expect(map.editor.preview).toBeNull();
    expect(map.layout).toBe(map.start);
    await waitFor(() => expect(announced()).toBe("Refund rules put back."));
    // The selection stays: Escape put the box back, it didn't leave it.
    expect(map.editor.selected).toEqual([S2]);
  });

  it("an unplaced tile's row: M picks it up, the arrows move through a drag's places drawing each result, Enter drops, one undo", async () => {
    const map = draw();
    act(() => {
      map.editor.apply(unplaceTile(map.layout, "c5"), "Code 5 taken off the map.");
    });
    const before = map.layout;
    const row = document.querySelector<HTMLElement>('[data-testid="map-source-tile"][data-key="c5"] [data-testid="map-source-row"]') as HTMLElement;
    expect(row).toHaveAttribute("aria-keyshortcuts", "M");
    act(() => row.focus());
    fireEvent.keyDown(row, { key: "m" });
    await waitFor(() => expect(announced()).toMatch(/^Code 5 picked up\. \d+ places it can go/));
    const seen: string[] = [];
    // Through every allowed place: into S2, its right quarter, and edges; each draws its result with Code 5 on the map.
    for (let press = 0; press < 12; press += 1) {
      fireEvent.keyDown(row, { key: "ArrowRight" });
      if (!map.editor.preview) break;
      expect(boxOfTile(map.editor.preview, "c5")).not.toBeNull();
      map.oneLayout();
      seen.push(boxOfTile(map.editor.preview, "c5")?.id as string);
    }
    expect(seen).toContain(S2);
    expect(seen.some((id) => id !== S2)).toBe(true);
    // Back to the move into S2, and drop it there.
    for (let press = 0; press < 12 && boxOfTile(map.editor.preview as MapLayout, "c5")?.id !== S2; press += 1) fireEvent.keyDown(row, { key: "ArrowLeft" });
    await waitFor(() => expect(announced()).toBe("Into Refund rules. Enter drops it here."));
    fireEvent.keyDown(row, { key: "Enter" });
    expect((nodeById(map.layout, S2) as { tiles: string[] }).tiles).toEqual(["p4", "c5", "k6"]);
    expect(map.editor.preview).toBeNull();
    map.sound();
    await waitFor(() => expect(announced()).toBe("Code 5 placed into Refund rules."));
    act(() => map.editor.undo());
    expect(map.layout).toEqual(before);
  });

  it("Escape on the row cancels: nothing is placed", async () => {
    const map = draw();
    act(() => {
      map.editor.apply(unplaceTile(map.layout, "c5"), "Code 5 taken off the map.");
    });
    const before = map.layout;
    const row = document.querySelector<HTMLElement>('[data-testid="map-source-tile"][data-key="c5"] [data-testid="map-source-row"]') as HTMLElement;
    fireEvent.keyDown(row, { key: "m" });
    fireEvent.keyDown(row, { key: "ArrowRight" });
    expect(map.editor.preview).not.toBeNull();
    fireEvent.keyDown(row, { key: "Escape" });
    expect(map.editor.preview).toBeNull();
    expect(map.layout).toBe(before);
    await waitFor(() => expect(announced()).toBe("Code 5 put back."));
  });

  it("M on the last tile of a box says to remove the box instead", () => {
    draw();
    fireEvent.click(tileEl("r9").querySelector("button, [tabindex]") ?? tileEl("r9"));
    key("m");
    expect(refusal()).toBe("Remove the box instead.");
  });
});
