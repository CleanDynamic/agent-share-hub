// LC-07: the maps say each thing once (LC README R1, R2, R4 and R6). The composer's map and the build page's wide map
// (`MapCanvas`, through `ReaderMap`) and the map by moments (`MomentMap`) provide what their session boxes say; LC-02 to LC-04's
// removals then apply on their own, and the map lays itself out again from the tiles' new heights. Tested by rule:
//   - after a removal, a tile's slot is as tall as its content (the slot is measured from the tile as drawn);
//   - every connector starts and ends on a tile's edge, before and after the tiles shrink;
//   - each output's connector is in its tag's colour, and its tile wears the same colour place.

import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { connectedMaking, connectedTree } from "@/dev/fixtures/connected";
import { wdBuild } from "@/dev/fixtures/wd";
import type { Step } from "@/lib/build/graph";
import { geometryOf, type Measure, type Rect } from "@/lib/build/mapGeometry";
import { mapLayoutOf } from "@/lib/build/mapLayout";
import { mapLinks, routeLines, type Point } from "@/lib/build/mapLines";
import { startFromBuild } from "@/lib/build/mapStart";
import { nestNodes } from "@/lib/build/nodes";
import { everyStep, stepEdgesOf, takenOrderOf, topTabsOf } from "@/lib/build/stepEdges";
import type { BuildStepsView } from "@/pages/site/build/buildModel";
import { MomentMap } from "@/pages/site/build/MomentMap";
import ReaderMap from "@/pages/site/build/ReaderMap";
import { readerViewOf } from "@/pages/site/build/readerView";
import { stepsViewOf } from "@/pages/dev/ConnectedGrouped";

import { MAP_VISUALISER_BUILDS, MAP_VISUALISER_LEGACY, MAP_VISUALISER_NAMES, type MapVisualiserName } from "../../../../e2e/fixtures/map-visualiser";
import type { ListResult } from "./buildListModel";
import { fileInk, inkFor } from "./canvasRecipes";
import { StepTile } from "./StepTile";

/** A line of text is 20px tall: the height jsdom gives an element is the number of its lines that hold words. */
const LINE = 20;
function contentHeight(el: Element | null): number {
  if (!el) return 0;
  let lines = 0;
  for (const each of [el, ...el.querySelectorAll("*")]) if ([...each.childNodes].some((child) => child.nodeType === 3 && (child.textContent ?? "").trim() !== "")) lines += 1;
  return lines * LINE;
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("min-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  Element.prototype.scrollIntoView = () => undefined;
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get(this: HTMLElement) { return contentHeight(this); } });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete (HTMLElement.prototype as { offsetHeight?: number }).offsetHeight;
});

const connectedView = (): BuildStepsView => stepsViewOf(connectedTree, connectedMaking);
/* TR-00: an output's connector is drawn today only to a made file that is a tile of its own, the shape the legacy fixture keeps (the
   IHT build is unchanged). TR-02 and TR-04 move this to the tile rule, where the output sits inside its step. */
function mvView(name: MapVisualiserName): BuildStepsView {
  const one = name === "iht" ? MAP_VISUALISER_BUILDS.iht : MAP_VISUALISER_LEGACY[name];
  const read = readerViewOf({ making: one.build.making } as never, nestNodes(one.nodes as never), new Map());
  if (!read) throw new Error(`no view for ${name}`);
  return { ...read, groups: read.map.groups, focus: null, onCopy: async () => true, resolveMedia: () => undefined, otherBody: () => null } as BuildStepsView;
}
const wdView = (): BuildStepsView => {
  const { tree, making } = wdBuild();
  return stepsViewOf(tree, making);
};

const EVERY_VIEW: [string, () => BuildStepsView][] = [["connected", connectedView], ["wd", wdView], ...MAP_VISUALISER_NAMES.map((name): [string, () => BuildStepsView] => [name, () => mvView(name)])];
const COLOURED_VIEWS: [string, () => BuildStepsView][] = EVERY_VIEW.filter(([name]) => name !== "connected");

function drawCanvas(view: BuildStepsView) {
  return render(
    <MemoryRouter>
      <ReaderMap view={view} announce={vi.fn()} onRead={vi.fn()} />
    </MemoryRouter>,
  );
}
const tileOf = (id: string) => screen.getAllByTestId("map-tile").find((tile) => tile.dataset.tileId === id) as HTMLElement;

describe("LC-07 Part 1: the canvas's box heads provide what they say", () => {
  it("a one-step session's box head says its title, so the step on the canvas draws none (Decision 5); a full session's step keeps it (R2)", () => {
    drawCanvas(connectedView());
    // Session 1 holds Step 1 alone, both "Brand brief": the head says it once.
    const one = tileOf("b1");
    expect(within(one).queryByRole("heading", { name: "Brand brief" })).toBeNull();
    // Session 2 holds Step 2 alone, titled "Homepage copy" under "Copy and palette": not the same title, so it stays.
    expect(within(tileOf("b2")).getByRole("heading", { name: "Homepage copy" })).toBeTruthy();
    // Session 4 holds six steps: each keeps its own title.
    expect(within(tileOf("b4")).getByRole("heading", { name: "Build the homepage" })).toBeTruthy();
  });

  it("'8 lines' and 'Last used' stay on the build page's map, where no code and no since line is drawn (R2)", () => {
    render(
      <MemoryRouter>
        <MomentMap view={connectedView()} phone={false} onRead={vi.fn()} />
      </MemoryRouter>,
    );
    const text = document.body.textContent ?? "";
    expect(text).toContain("CSS · 8 lines");
    expect(text).toContain("3 test cases · Last used 6 Oct 2026");
    expect(text).not.toContain("Generated with Claude Code");
  });
});

describe("LC-07 Part 2: lay out again", () => {
  it.each(EVERY_VIEW)("%s: after a removal, every tile's slot is as tall as its content", (_name, viewOf) => {
    drawCanvas(viewOf());
    for (const tile of screen.getAllByTestId("map-tile")) {
      const card = tile.firstElementChild;
      expect(tile.style.height).toBe(`${contentHeight(card)}px`);
    }
  });

  it("the tile whose title the head says is shorter than the same tile with nothing said above it, by that line", () => {
    const view = connectedView();
    drawCanvas(view);
    const onCanvas = Number.parseFloat(tileOf("b1").style.height);
    cleanup();
    const step = view.steps.find((entry) => entry.step.id === "b1")?.step as Step;
    const { container } = render(
      <MemoryRouter>
        <StepTile tile={{ step }} steps={view.steps.map((entry) => entry.step)} show={["text"]} />
      </MemoryRouter>,
    );
    expect(contentHeight(container.firstElementChild) - onCanvas).toBe(LINE);
  });

  it("'Used in' sits on the kind line at the top right of an output's tile, so the tile is no taller (R6)", () => {
    drawCanvas(mvView("iht"));
    const used = screen.getAllByTestId("map-used-in");
    expect(used.length).toBeGreaterThan(0);
    for (const one of used) {
      const row = one.parentElement as HTMLElement;
      expect(row.style.display).toBe("flex");
      expect(row.children).toHaveLength(2);
      expect(row.children[1]).toBe(one);
      expect(row.children[0].getAttribute("data-testid")).toMatch(/eyebrow|type/);
      expect(one.style.whiteSpace).toBe("nowrap");
    }
  });

  it("on the map by moments, 'Used in' keeps clear of the chevron over the tile's corner", () => {
    render(
      <MemoryRouter>
        <MomentMap view={connectedView()} phone={false} onRead={vi.fn()} />
      </MemoryRouter>,
    );
    const used = screen.getAllByTestId("map-used-in");
    expect(used.map((one) => one.textContent)).toEqual(["Used in Step 2", "Used in Step 4", "Used in Step 4", "Used in Step 9"]);
    for (const one of used) expect(Number.parseFloat((one.parentElement as HTMLElement).style.paddingRight)).toBeGreaterThan(0);
  });

  /* Pure: the routes from a geometry measured at two sets of heights. A line always leaves one tile's edge and ends on another's. */
  const EPS = 0.5;
  const onEdge = (rect: Rect, point: Point): boolean => {
    const within_ = (v: number, lo: number, hi: number) => v >= lo - EPS && v <= hi + EPS;
    const near = (a: number, b: number) => Math.abs(a - b) <= EPS;
    return (within_(point.y, rect.y, rect.y + rect.height) && (near(point.x, rect.x) || near(point.x, rect.x + rect.width))) || (within_(point.x, rect.x, rect.x + rect.width) && (near(point.y, rect.y) || near(point.y, rect.y + rect.height)));
  };
  it.each(EVERY_VIEW)("%s: every connector starts and ends on a tile's edge, before and after the tiles shrink", (_name, viewOf) => {
    const view = viewOf();
    const steps = view.steps.map((entry) => entry.step) as Step[];
    const results: ListResult[] = view.results.map((result) => ({ id: result.id, title: result.title, holds: "", facts: result.facts, from: result.from }) as ListResult);
    const layout = mapLayoutOf(view.making) ?? startFromBuild(steps, view.map.groups, view.making ?? {}, results);
    const lines = mapLinks(steps, view.map.files, layout, results);
    for (const shrink of [0, 40]) {
      const measure: Measure = { tile: (id) => ({ height: 160 - (id.length % 3) * shrink / 2 - shrink, minWidth: 200 }), chrome: (node) => ({ head: node.kind === "box" ? 48 : 0, noteWidth: 200 }) };
      const geometry = geometryOf(layout, measure);
      const routes = routeLines(geometry, lines, layout);
      expect(routes.length).toBe(lines.filter((line) => !line.hidden).length);
      for (const route of routes) {
        expect(onEdge(geometry.tiles[route.from], route.points[0])).toBe(true);
        expect(onEdge(geometry.tiles[route.to], route.points[route.points.length - 1])).toBe(true);
      }
    }
  });
});

describe("LC-07 Part 3: an output's connector is in its colour (R4)", () => {
  it.each(COLOURED_VIEWS)("%s: each output's connector colour equals its tag's, and its tile wears the same place", (_name, viewOf) => {
    const view = viewOf();
    const steps = view.steps.map((entry) => entry.step) as Step[];
    const names = Object.fromEntries(view.map.files.filter((file) => file.name).map((file) => [file.id, file.name]));
    const ctx = { steps, names };
    const order = takenOrderOf(ctx);
    const results: ListResult[] = view.results.map((result) => ({ id: result.id, title: result.title, holds: "", facts: result.facts, from: result.from }) as ListResult);
    const layout = mapLayoutOf(view.making) ?? startFromBuild(steps, view.map.groups, view.making ?? {}, results);
    const lines = mapLinks(steps, view.map.files, layout, results).filter((line) => !line.hidden);
    const canvasTheme = inkFor(layout.background).theme;
    drawCanvas(view);
    const drawn = new Map(screen.getAllByTestId("map-line").map((el) => [el.getAttribute("data-line-id"), el]));
    let coloured = 0;
    for (const line of lines) {
      const el = drawn.get(line.id) as Element;
      const place = line.carries ? order.get(line.carries) : undefined;
      if (place === undefined) {
        expect(el.getAttribute("data-output-order")).toBeNull();
        continue;
      }
      coloured += 1;
      // The tag on the step that takes it in, as the List draws it.
      const top = steps.find((one) => one.id === line.to) as Step;
      const taker = everyStep([top]).find((one) => one.uses.some((use) => use.node_id === line.carries)) as Step;
      const tag = topTabsOf(stepEdgesOf(taker, ctx).inputs.filter((row) => row.id === line.carries), (n) => fileInk(n, canvasTheme))[0];
      expect(el.getAttribute("stroke")).toBe(tag.colour);
      expect(el.getAttribute("data-output-order")).toBe(String(place));
      // The tile it leaves, when the line carries the tile itself, wears the same colour place, drawn in the tile's theme.
      // (A long build draws only the boxes near the screen, so a tile far down may not be drawn yet.)
      if (line.carries === line.from && screen.getAllByTestId("map-tile").some((tile) => tile.dataset.tileId === line.from)) {
        const edge = within(tileOf(line.from)).getByTestId("map-output-edge");
        expect(edge.closest("[data-output-order]")?.getAttribute("data-output-order")).toBe(String(place));
        expect(edge.getAttribute("data-output-ink")).toBe(fileInk(place, "dusk"));
      }
    }
    expect(coloured).toBeGreaterThan(0);
  });

  it("a check's dashed line to the step it tests carries that step's colour; a line that hands nothing on keeps the canvas's ink", () => {
    drawCanvas(mvView("iht"));
    const lines = screen.getAllByTestId("map-line");
    const tests = lines.filter((el) => el.getAttribute("stroke-dasharray"));
    expect(tests.length).toBeGreaterThan(0);
    for (const el of tests) expect(el.getAttribute("data-output-order")).not.toBeNull();
    for (const el of lines.filter((one) => one.getAttribute("data-output-order") === null)) expect(el.getAttribute("stroke")).toBe("var(--text2)");
  });
});
