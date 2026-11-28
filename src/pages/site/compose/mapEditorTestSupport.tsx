// MS-08b: test support for the map editor — the editor drawn on a fixture with its state in reach, pointer events with a
// position (jsdom has no PointerEvent), and the drawn lines read back from the canvas.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, vi } from "vitest";

import { mapSandboxFixture, type MapSandboxName } from "@/dev/fixtures/mapSandbox";
import type { Rect } from "@/lib/build/mapGeometry";
import type { MapLayout } from "@/lib/build/mapLayout";
import { orderFacts } from "@/lib/build/mapOrder";

import { BuildAnnouncer } from "./BuildAnnouncer";
import { MapEditor, useMapEditorFor } from "./MapEditor";
import type { MapEditor as MapEditorState } from "./useMapEditor";

/** The editor needs a wide viewport to show "On the map" beside the canvas. */
export function stubWidth(px: number) {
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    return { matches: min ? px >= Number(min[1]) : max ? px <= Number(max[1]) : false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined };
  });
}

/** jsdom has no PointerEvent: pointer events would arrive without their position. */
export class TestPointerEvent extends MouseEvent {
  pointerId: number;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
  }
}

export function setUpEditorTests() {
  stubWidth(1280);
  vi.stubGlobal("PointerEvent", TestPointerEvent);
}

/** The editor on a fixture, nothing stored, with its state and the build's facts in reach. */
export function drawEditor(name: MapSandboxName = "supportInbox") {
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
  const rendered = render(
    <BuildAnnouncer>
      <Harness />
    </BuildAnnouncer>,
  );
  return {
    rendered,
    fixture,
    facts,
    save,
    start: held.editor.layout,
    get editor() {
      return held.editor;
    },
    get layout() {
      return held.editor.layout;
    },
    /** A box's rectangle on the stored layout's canvas (jsdom: the canvas starts at the screen's corner). */
    rect(id: string): Rect {
      return held.editor.geometry?.nodes[id] as Rect;
    },
    apply(layout: MapLayout, sentence = "Changed.") {
      act(() => {
        held.editor.apply({ ok: true, layout, changed: [] }, sentence);
      });
    },
  };
}

export type DrawnEditor = ReturnType<typeof drawEditor>;
export type Point = { x: number; y: number };

export const boxEl = (id: string) => document.querySelector<HTMLElement>(`[data-testid="map-box"][data-box-id="${id}"]`) as HTMLElement;
export const tileEl = (id: string) => document.querySelector<HTMLElement>(`[data-testid="map-tile"][data-tile-id="${id}"]`) as HTMLElement;
export const headOf = (id: string) => boxEl(id).querySelector<HTMLElement>('[data-testid="map-box-head"]') as HTMLElement;
export const announced = () => screen.getByTestId("build-announcer").textContent ?? "";
export const middle = (rect: Rect): Point => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });

export function press(el: HTMLElement, at: Point) {
  fireEvent.pointerDown(el, { clientX: at.x, clientY: at.y, button: 0, pointerId: 1 });
}
export function moveTo(at: Point) {
  fireEvent.pointerMove(document.body, { clientX: at.x, clientY: at.y, pointerId: 1 });
}
export function release() {
  fireEvent.pointerUp(document.body, { pointerId: 1 });
}
/** Press in a box's head band and drag to `to`. jsdom lays nothing out, so the box is at the screen's top: 12 px down is its head band. */
export function dragBox(map: DrawnEditor, id: string, to: Point) {
  const rect = map.rect(id);
  press(headOf(id), { x: rect.x + 30, y: 12 });
  moveTo(to);
}

/* ── the lines as drawn ── */

export interface DrawnLine {
  id: string;
  el: SVGElement;
  points: Point[];
  opacity: number;
}

/** Every build line drawn on the canvas, with its points. */
export function drawnLines(): DrawnLine[] {
  return [...document.querySelectorAll<SVGElement>('[data-testid="map-line"]')].map((el) => ({
    id: el.getAttribute("data-line-id") as string,
    el,
    points: (el.getAttribute("points") ?? "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((pair) => {
        const [x, y] = pair.split(",").map(Number);
        return { x, y };
      }),
    opacity: Number((el.closest("[data-lines]") as SVGElement | null)?.getAttribute("opacity") ?? el.getAttribute("opacity") ?? 1),
  }));
}

/** The slots of tiles drawn on screen: in a box that isn't hidden, and not hidden themselves. */
export function drawnSlots(geometry: { tiles: Record<string, Rect> }): Record<string, Rect> {
  const out: Record<string, Rect> = {};
  for (const el of document.querySelectorAll<HTMLElement>('[data-testid="map-tile"]')) {
    const box = el.closest<HTMLElement>('[data-testid="map-box"]');
    if (el.style.visibility === "hidden" || box?.style.visibility === "hidden") continue;
    const id = el.dataset.tileId as string;
    if (geometry.tiles[id]) out[id] = geometry.tiles[id];
  }
  return out;
}

/** A point on the edge of a rectangle, within a lane's spacing of it (bundled lines are shifted along the edge, never off it). */
export function onEdge(point: Point, rect: Rect, slack = 0.5): boolean {
  const inX = point.x >= rect.x - slack && point.x <= rect.x + rect.width + slack;
  const inY = point.y >= rect.y - slack && point.y <= rect.y + rect.height + slack;
  const atX = Math.abs(point.x - rect.x) <= slack || Math.abs(point.x - rect.x - rect.width) <= slack;
  const atY = Math.abs(point.y - rect.y) <= slack || Math.abs(point.y - rect.y - rect.height) <= slack;
  return (atX && inY) || (atY && inX);
}

/** Every drawn line starts and ends on the edge of a drawn tile's slot. */
export function expectLinesEndAtDrawnTiles(slots: Record<string, Rect>) {
  const rects = Object.values(slots);
  for (const line of drawnLines()) {
    const first = line.points[0];
    const last = line.points[line.points.length - 1];
    expect(rects.some((rect) => onEdge(first, rect)), `${line.id} starts at a drawn tile`).toBe(true);
    expect(rects.some((rect) => onEdge(last, rect)), `${line.id} ends at a drawn tile`).toBe(true);
  }
}
