// MS-08b — lines in the editor: no line ever ends at nothing; while something moves its lines are hidden and the rest are
// quiet; on release every line is back, at full strength, routed for the layout drawn.

import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { geometryOf } from "@/lib/build/mapGeometry";
import { mapLinks, routeLines } from "@/lib/build/mapLines";

import { LINES } from "./canvasRecipes";
import { drawEditor, drawnLines, drawnSlots, dragBox, expectLinesEndAtDrawnTiles, middle, moveTo, release, setUpEditorTests, type DrawnEditor } from "./mapEditorTestSupport";

beforeEach(setUpEditorTests);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const S1 = "m-box-typed-s1";

describe("no line ever ends at nothing", () => {
  it("lifting S1 on the support inbox leaves no line ending where S1 was", () => {
    const map = drawEditor();
    const s1 = map.rect(S1);
    // Lifted, with nowhere to be yet: S1's place is drawn empty.
    dragBox(map, S1, { x: s1.x + 40, y: s1.y + 60 });
    expect(screen.getByTestId("map-lifted")).toBeTruthy();
    expectLinesEndAtDrawnTiles(drawnSlots(map.editor.geometry as NonNullable<typeof map.editor.geometry>));
  });
});

/* ── Part 2: lines while something moves ── */

/** The id of the line from one tile to another, as the build gives it. */
function lineId(map: DrawnEditor, from: string, to: string): string {
  const { steps, files, results } = map.fixture;
  const found = mapLinks(steps, files, map.layout, results).find((line) => line.from === from && line.to === to);
  if (!found) throw new Error(`no line ${from} to ${to}`);
  return found.id;
}
const S1_TILES = ["p1", "f2", "p3"];
const touchesS1 = (id: string) => S1_TILES.some((tile) => id.startsWith(`${tile}>`) || id.includes(`>${tile}:`));

/** Every line drawn is the routing of the layout on screen, for every tile drawn. */
function expectRoutedFor(map: DrawnEditor) {
  const layout = map.editor.preview ?? map.layout;
  const geometry = geometryOf(layout, map.editor.measure as NonNullable<typeof map.editor.measure>);
  const { steps, files, results } = map.fixture;
  const expected = routeLines(geometry, mapLinks(steps, files, layout, results), layout);
  const drawn = drawnLines();
  expect(drawn.map((line) => line.id).sort()).toEqual(expected.map((route) => route.id).sort());
  for (const route of expected) expect(drawn.find((line) => line.id === route.id)?.points).toEqual(route.points.map((point) => ({ x: point.x, y: point.y })));
}

describe("lines while something moves", () => {
  it("lift S1: no line touches its tiles, 4 to 3 and 3 to 7 are gone, 4 to 5 and 6 to 5 are drawn at 40 %", () => {
    const map = drawEditor();
    const fourToThree = lineId(map, "p4", "p3");
    const threeToSeven = lineId(map, "p3", "a7");
    const fourToFive = lineId(map, "p4", "c5");
    const fiveToSix = lineId(map, "c5", "k6");
    expect(drawnLines().map((line) => line.id)).toEqual(expect.arrayContaining([fourToThree, threeToSeven, fourToFive, fiveToSix]));
    expect(drawnLines().every((line) => line.opacity === 1)).toBe(true);
    const s1 = map.rect(S1);
    dragBox(map, S1, { x: s1.x + 40, y: s1.y + 60 });
    const ids = drawnLines().map((line) => line.id);
    expect(ids.some(touchesS1)).toBe(false);
    expect(ids).not.toContain(fourToThree);
    expect(ids).not.toContain(threeToSeven);
    expect(ids).toEqual(expect.arrayContaining([fourToFive, fiveToSix]));
    expect(drawnLines().every((line) => line.opacity === LINES.quiet)).toBe(true);
    // Over an allowed place its result is drawn: S1 is drawn there, its lines still hidden, the others quiet.
    const s2 = map.rect("m-box-typed-s2");
    moveTo(middle(s2));
    expect(map.editor.preview).not.toBeNull();
    expect(drawnLines().map((line) => line.id).some(touchesS1)).toBe(false);
    expect(drawnLines().every((line) => line.opacity === LINES.quiet)).toBe(true);
    // The copy carries no lines.
    expect(screen.getByTestId("map-lifted").querySelector("svg, polyline, line")).toBeNull();
    // Bars and reasons sit above lines: the moving layer comes after the lines in the drawing order.
    const svg = drawnLines()[0].el.closest("svg") as SVGElement;
    const layer = screen.getByTestId("map-moving-layer");
    expect(svg.compareDocumentPosition(layer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("release on an allowed place: every line back at full strength, routed for the new layout", () => {
    const map = drawEditor();
    const s2 = map.rect("m-box-typed-s2");
    dragBox(map, S1, middle(s2));
    release();
    expect(map.layout).not.toBe(map.start);
    expect(drawnLines().every((line) => line.opacity === 1)).toBe(true);
    expect(drawnLines().map((line) => line.id).some(touchesS1)).toBe(true);
    expectRoutedFor(map);
  });

  it("Escape: every line back at full strength, routed for the old layout", () => {
    const map = drawEditor();
    const before = drawnLines().map((line) => ({ id: line.id, points: line.points }));
    const s2 = map.rect("m-box-typed-s2");
    dragBox(map, S1, middle(s2));
    fireEvent.keyDown(document.body, { key: "Escape" });
    release();
    expect(map.layout).toBe(map.start);
    expect(drawnLines().every((line) => line.opacity === 1)).toBe(true);
    expect(drawnLines().map((line) => ({ id: line.id, points: line.points }))).toEqual(before);
    expectRoutedFor(map);
  });

  it("a gutter drag quiets the lines; its release brings them back", () => {
    const map = drawEditor();
    const edge = screen.getAllByTestId("map-edge")[0];
    const at = map.editor.geometry?.edges[0] as NonNullable<typeof map.editor.geometry>["edges"][number];
    fireEvent.pointerDown(edge, { clientX: at.x + 12, clientY: at.top + 20, pointerId: 1 });
    fireEvent.pointerMove(edge, { clientX: at.x + 60, clientY: at.top + 20, pointerId: 1 });
    expect(drawnLines().every((line) => line.opacity === LINES.quiet)).toBe(true);
    act(() => {
      fireEvent.pointerUp(edge, { pointerId: 1 });
    });
    expect(drawnLines().every((line) => line.opacity === 1)).toBe(true);
    expectRoutedFor(map);
  });

  it("by key: a box picked up hides its lines and quiets the rest; Escape brings them back", () => {
    const map = drawEditor();
    fireEvent.click(document.querySelector(`[data-testid="map-box"][data-box-id="${S1}"]`) as HTMLElement);
    fireEvent.keyDown(screen.getByTestId("map-canvas-column"), { key: "m" });
    expect(drawnLines().map((line) => line.id).some(touchesS1)).toBe(false);
    expect(drawnLines().every((line) => line.opacity === LINES.quiet)).toBe(true);
    fireEvent.keyDown(screen.getByTestId("map-canvas-column"), { key: "Escape" });
    expect(drawnLines().map((line) => line.id).some(touchesS1)).toBe(true);
    expect(drawnLines().every((line) => line.opacity === 1)).toBe(true);
  });
});
