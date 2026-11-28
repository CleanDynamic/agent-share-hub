// MS-08b — lines in the editor: no line ever ends at nothing; while something moves its lines are hidden and the rest are
// quiet; on release every line is back, at full strength, routed for the layout drawn.

import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { geometryOf } from "@/lib/build/mapGeometry";
import type { MapLayout } from "@/lib/build/mapLayout";
import { mapLinks, routeLines } from "@/lib/build/mapLines";
import { t } from "@/lib/theme/tokens";

import { LINES, lineColourFor } from "./canvasRecipes";
import { announced, drawEditor, drawnLines, drawnSlots, dragBox, expectLinesEndAtDrawnTiles, middle, moveTo, release, setUpEditorTests, type DrawnEditor } from "./mapEditorTestSupport";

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

/* ── Part 4: selecting a line ── */

const hitOf = (key: string) => document.querySelector(`[data-testid="map-line-hit"][data-line-key="${key}"]`) as SVGElement;
const lineEl = (id: string) => document.querySelector(`[data-testid="map-line"][data-line-id="${id}"]`) as SVGElement;
const barButtons = () => [...screen.getByTestId("map-floating-bar").querySelectorAll<HTMLElement>("button")].map((button) => button.dataset.testid);
/** Open the bar's ··· menu, after letting a menu that just closed hand its focus back. */
async function openMore() {
  await act(() => new Promise((done) => setTimeout(done, 0)));
  if (!screen.queryByTestId("map-more-menu")) fireEvent.keyDown(screen.getByTestId("map-more"), { key: "Enter" });
  return screen.findByTestId("map-more-menu");
}
const column = () => screen.getByTestId("map-canvas-column");

describe("selecting a line", () => {
  it("a click on a line's hit stroke selects it: 2 px wider in evidence, with its bar; Escape and a canvas click clear it", () => {
    const map = drawEditor();
    const id = lineId(map, "p4", "p3");
    expect(hitOf(`line:${id}`).getAttribute("stroke-width")).toBe("9");
    fireEvent.click(hitOf(`line:${id}`));
    expect(map.editor.lines).toEqual([`line:${id}`]);
    expect(map.editor.selected).toEqual([]);
    expect(lineEl(id).getAttribute("data-selected")).toBe("true");
    expect(Number(lineEl(id).getAttribute("stroke-width"))).toBeCloseTo(LINES.width + 2);
    expect(lineEl(id).getAttribute("stroke")).toBe(t.evidence);
    expect(screen.getByTestId("map-floating-name")).toHaveTextContent("Prompt 3 uses Prompt 4");
    expect(barButtons()).toEqual(["map-line-label-button", "map-more"]);
    fireEvent.keyDown(column(), { key: "Escape" });
    expect(map.editor.lines).toEqual([]);
    expect(lineEl(id).getAttribute("data-selected")).toBeNull();
    fireEvent.click(hitOf(`line:${id}`));
    fireEvent.click(screen.getByTestId("map-canvas"));
    expect(map.editor.lines).toEqual([]);
  });

  it("by key: with a tile selected L moves through its lines, saying each; Enter selects the one reached", async () => {
    const map = drawEditor();
    act(() => map.editor.select("p3"));
    fireEvent.keyDown(column(), { key: "l" });
    await waitFor(() => expect(announced()).toMatch(/^Prompt 3 .+\. Line 1 of 3\. Enter selects it\.$/));
    const first = document.querySelector('[data-testid="map-line"][data-selected]')?.getAttribute("data-line-id");
    expect(first).toBeTruthy();
    fireEvent.keyDown(column(), { key: "l" });
    await waitFor(() => expect(announced()).toMatch(/Line 2 of 3\./));
    const second = document.querySelector('[data-testid="map-line"][data-selected]')?.getAttribute("data-line-id");
    expect(second).not.toBe(first);
    fireEvent.keyDown(column(), { key: "Enter" });
    expect(map.editor.lines).toEqual([`line:${second}`]);
  });

  it("a two-way arrow is selectable the same way, named by its ends", () => {
    const map = drawEditor();
    map.apply({ ...map.layout, twoWay: [{ a: { box: "m-box-typed-s1" }, b: { box: "m-box-typed-s2" } }] });
    expect(screen.getByTestId("map-two-way").getAttribute("stroke")).toBe(LINES.twoWayColour);
    fireEvent.click(hitOf("two:0"));
    expect(map.editor.lines).toEqual(["two:0"]);
    expect(screen.getByTestId("map-floating-name")).toHaveTextContent("Two-way arrow between Classify and Refund rules");
  });
});

/* ── Part 5: style and label ── */

describe("style and label", () => {
  it("the ··· menu: six named colours, four thicknesses, Copy style; Reset style once the line has a style", async () => {
    const map = drawEditor();
    fireEvent.click(hitOf(`line:${lineId(map, "p4", "p3")}`));
    const menu = await openMore();
    expect([...menu.querySelectorAll('[role="menuitemradio"]')].map((item) => item.textContent)).toEqual(["Ink line", "Grey line", "Green line", "Amber line", "Blue line", "Violet line", "Thin", "Regular", "Thick", "Heavy"]);
    expect(within(menu).getByTestId("map-line-colour-ink")).toHaveAttribute("aria-checked", "true");
    expect(within(menu).getByTestId("map-line-width-1-3")).toHaveAttribute("aria-checked", "true");
    expect(within(menu).getAllByRole("group").map((group) => group.getAttribute("aria-label")).filter(Boolean)).toEqual(["Colour", "Thickness"]);
    expect(within(menu).getByTestId("map-line-copy-style")).toBeTruthy();
    expect(within(menu).queryByTestId("map-line-reset-style")).toBeNull();
    expect(within(menu).queryByTestId("map-line-paste-style")).toBeNull();
  });

  it("colour and thickness: each one undo step, saved; the arrowhead takes the colour; a dash never changes", async () => {
    const map = drawEditor();
    const id = lineId(map, "p4", "p3");
    const tests = lineId(map, "c5", "k6");
    fireEvent.click(hitOf(`line:${id}`));
    fireEvent.click(within(await openMore()).getByTestId("map-line-colour-green"));
    expect(map.layout.lineStyles[id]).toEqual({ color: "green" });
    await waitFor(() => expect(announced()).toBe("Line colour: Green."));
    fireEvent.click(within(await openMore()).getByTestId("map-line-width-2"));
    expect(map.layout.lineStyles[id]).toEqual({ color: "green", width: 2 });
    act(() => map.editor.selectLine(null));
    const green = lineColourFor("green", map.layout.background);
    expect(lineEl(id).getAttribute("stroke")).toBe(green);
    expect(lineEl(id).getAttribute("stroke-width")).toBe("2");
    const head = document.querySelector(lineEl(id).getAttribute("marker-end")?.slice(5, -1) ? `#${CSS.escape(lineEl(id).getAttribute("marker-end")?.slice(5, -1) as string)} path` : "") as SVGElement;
    expect(head.getAttribute("fill")).toBe(green);
    expect(lineEl(id).getAttribute("stroke-dasharray")).toBeNull();
    // A tests line restyled stays dashed.
    fireEvent.click(hitOf(`line:${tests}`));
    fireEvent.click(within(await openMore()).getByTestId("map-line-colour-amber"));
    expect(lineEl(tests).getAttribute("stroke-dasharray")).toBe(LINES.dash);
    expect(drawnLines().filter((line) => line.el.getAttribute("stroke-dasharray")).map((line) => line.id)).toEqual([tests]);
    // Saved like any step (after the save's pause).
    await waitFor(() => expect((map.save.mock.calls.at(-1)?.[0] as MapLayout | undefined)?.lineStyles[tests]).toEqual({ color: "amber" }), { timeout: 2000 });
    act(() => map.editor.undo());
    expect(map.layout.lineStyles[tests]).toBeUndefined();
    expect(map.layout.lineStyles[id]).toEqual({ color: "green", width: 2 });
  });

  it("Label: a field on the line, 40 characters at most; Enter sets it, drawn as a chip; Escape leaves it as it was; one undo step", async () => {
    const map = drawEditor();
    const id = lineId(map, "p4", "p3");
    fireEvent.click(hitOf(`line:${id}`));
    fireEvent.click(screen.getByTestId("map-line-label-button"));
    const field = screen.getByTestId("map-line-label-field") as HTMLInputElement;
    expect(field).toHaveAttribute("maxLength", "40");
    expect(field).toHaveAccessibleName("Label for Prompt 3 uses Prompt 4");
    fireEvent.change(field, { target: { value: "feeds the rules" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(map.layout.lineStyles[id]).toEqual({ label: "feeds the rules" });
    const chip = document.querySelector(`[data-testid="map-line-label"][data-line-key="line:${id}"]`) as HTMLElement;
    expect(chip).toHaveTextContent("feeds the rules");
    expect(chip.style.fontSize).toBe("11.5px");
    expect(screen.getByTestId("map-floating-name")).toHaveTextContent("Prompt 3 uses Prompt 4: feeds the rules");
    fireEvent.click(screen.getByTestId("map-line-label-button"));
    const again = screen.getByTestId("map-line-label-field") as HTMLInputElement;
    fireEvent.change(again, { target: { value: "something else" } });
    fireEvent.keyDown(again, { key: "Escape" });
    expect(map.layout.lineStyles[id]).toEqual({ label: "feeds the rules" });
    act(() => map.editor.undo());
    expect(map.layout.lineStyles[id]).toBeUndefined();
    expect(document.querySelector('[data-testid="map-line-label"]')).toBeNull();
  });

  it("labels are hidden while something moves", () => {
    const map = drawEditor();
    const id = lineId(map, "p4", "c5");
    map.apply({ ...map.layout, lineStyles: { [id]: { label: "writes the code" } } });
    expect(document.querySelector('[data-testid="map-line-label"]')).toBeTruthy();
    dragBox(map, "m-box-typed-s3", { x: 10, y: 10 });
    expect(document.querySelector('[data-testid="map-line-label"]')).toBeNull();
    release();
    expect(document.querySelector('[data-testid="map-line-label"]')).toBeTruthy();
  });

  it("Copy style and Paste style: a line's colour and thickness paste onto every line selected; Reset style clears", async () => {
    const map = drawEditor();
    const a = lineId(map, "p4", "p3");
    const b = lineId(map, "p4", "c5");
    const c = lineId(map, "p1", "f2");
    map.apply({ ...map.layout, lineStyles: { [a]: { color: "violet", width: 3, label: "kept to itself" } } });
    fireEvent.click(hitOf(`line:${a}`));
    fireEvent.click(within(await openMore()).getByTestId("map-line-copy-style"));
    fireEvent.click(hitOf(`line:${b}`));
    fireEvent.click(hitOf(`line:${c}`), { shiftKey: true });
    expect(map.editor.lines).toEqual([`line:${b}`, `line:${c}`]);
    expect(screen.getByTestId("map-floating-name")).toHaveTextContent("2 lines");
    const paste = within(await openMore()).getByTestId("map-line-paste-style");
    fireEvent.click(paste);
    expect(map.layout.lineStyles[b]).toEqual({ color: "violet", width: 3 });
    expect(map.layout.lineStyles[c]).toEqual({ color: "violet", width: 3 });
    await waitFor(() => expect(announced()).toBe("Style pasted onto 2 lines."));
    fireEvent.click(within(await openMore()).getByTestId("map-line-reset-style"));
    expect(map.layout.lineStyles[b]).toBeUndefined();
    expect(map.layout.lineStyles[c]).toBeUndefined();
    expect(map.layout.lineStyles[a]).toEqual({ color: "violet", width: 3, label: "kept to itself" });
  });

  it("a two-way arrow takes a label, colour and thickness; its default colour stays evidence; Ink is stored for it", async () => {
    const map = drawEditor();
    map.apply({ ...map.layout, twoWay: [{ a: { box: "m-box-typed-s1" }, b: { box: "m-box-typed-s2" } }] });
    fireEvent.click(hitOf("two:0"));
    const menu = await openMore();
    expect(within(menu).getByTestId("map-line-colour-ink")).toHaveAttribute("aria-checked", "false");
    fireEvent.click(within(menu).getByTestId("map-line-colour-ink"));
    expect(map.layout.twoWay[0].style).toEqual({ color: "ink" });
    fireEvent.click(screen.getByTestId("map-line-label-button"));
    const field = screen.getByTestId("map-line-label-field");
    fireEvent.change(field, { target: { value: "same time" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(map.layout.twoWay[0].style).toEqual({ color: "ink", label: "same time" });
    expect(document.querySelector('[data-testid="map-line-label"][data-line-key="two:0"]')).toHaveTextContent("same time");
  });
});

/* ── Part 6: words ── */

describe("where styles and labels show", () => {
  it("a tile's description carries the label with its line's sentence", () => {
    const map = drawEditor();
    const id = lineId(map, "p4", "p3");
    map.apply({ ...map.layout, lineStyles: { [id]: { label: "feeds the rules" } } });
    const p3 = document.querySelector('[data-testid="map-tile"][data-tile-id="p3"]') as HTMLElement;
    expect(document.getElementById(p3.getAttribute("aria-describedby") as string)?.textContent).toContain("Prompt 3 uses Prompt 4: feeds the rules.");
  });
});

describe("a selected line while something moves", () => {
  it("its bar goes while a box is carried, and its arrowhead never grows with the selection", () => {
    const map = drawEditor();
    const id = lineId(map, "c5", "k6");
    const headSize = () => {
      const marker = document.getElementById(lineEl(id).getAttribute("marker-end")?.slice(5, -1) as string) as Element;
      return Number(marker.getAttribute("markerWidth"));
    };
    const before = headSize();
    fireEvent.click(hitOf(`line:${id}`));
    expect(headSize()).toBe(before);
    expect(screen.getByTestId("map-floating-bar")).toBeTruthy();
    dragBox(map, S1, { x: map.rect(S1).x + 40, y: map.rect(S1).y + 60 });
    expect(screen.queryByTestId("map-floating-bar")).toBeNull();
    release();
    expect(screen.getByTestId("map-floating-bar")).toBeTruthy();
  });
});
