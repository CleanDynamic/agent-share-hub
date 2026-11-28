import { describe, expect, it } from "vitest";

import { mapSandboxFixture } from "@/dev/fixtures/mapSandbox";

import { MAP_GRID, geometryOf, type MapGeometry, type Rect } from "./mapGeometry";
import { boxes, type MapLayout } from "./mapLayout";
import { LANE_SPACING, crossingCount, crossingsBetween, hiddenCount, lineWords, linkIdsOf, mapLinks, placeLabels, pruneLineStyles, routeLines, styleOfLine, type MapLine, type MapRoute, type Point } from "./mapLines";
import { allowedDrops, orderFacts } from "./mapOrder";
import { INBOX, box, fiftyLayout, inbox, inboxBare, layout, measureFor, split } from "./mapSandboxTestSupport";

const fixture = mapSandboxFixture("supportInbox");
const linesOf = (map: MapLayout, name: "supportInbox" | "fiftyTiles" = "supportInbox") => {
  const build = mapSandboxFixture(name);
  return mapLinks(build.steps, build.files, map, build.results);
};
const lineOf = (lines: readonly MapLine[], id: string) => lines.find((line) => line.id === id) as MapLine;
const routeOf = (routes: readonly MapRoute[], id: string) => routes.find((route) => route.id === id) as MapRoute;
const segments = (points: readonly Point[]) => points.slice(1).map((point, at) => [points[at], point] as const);
const EPSILON = 0.01;
const inside = (rect: Rect, a: Point, b: Point) =>
  Math.max(a.x, b.x) > rect.x + EPSILON && Math.min(a.x, b.x) < rect.x + rect.width - EPSILON && Math.max(a.y, b.y) > rect.y + EPSILON && Math.min(a.y, b.y) < rect.y + rect.height - EPSILON;

/** A line made by hand, for layouts whose tiles aren't a build. */
const line = (from: string, to: string, over: Partial<MapLine> = {}): MapLine => ({
  id: `${from}>${to}:uses`,
  from,
  to,
  linkIds: [`${from}>${to}:uses`],
  sentences: [`${to} uses ${from}`],
  label: `${to} uses ${from}.`,
  dashed: false,
  hidden: false,
  inner: false,
  ...over,
});

function expectRightAngles(routes: readonly MapRoute[]) {
  for (const route of routes) {
    expect(route.points.length).toBeGreaterThanOrEqual(2);
    for (const [a, b] of segments(route.points)) expect(Math.abs(a.x - b.x) < EPSILON || Math.abs(a.y - b.y) < EPSILON).toBe(true);
  }
}

/** No route crosses a box but its two end boxes, and inside those only its own tile's row or column, or the padding. */
function expectClearOfBoxes(geometry: MapGeometry, routes: readonly MapRoute[]) {
  for (const route of routes) {
    const ends = [geometry.tiles[route.from], geometry.tiles[route.to]];
    const endBoxes = new Set(ends.map((slot) => slot.box));
    for (const [a, b] of segments(route.points)) {
      for (const leaf of geometry.leaves) {
        const rect = geometry.nodes[leaf];
        if (!inside(rect, a, b)) continue;
        expect(endBoxes.has(leaf), `${route.id} crosses ${leaf}`).toBe(true);
        for (const slot of Object.values(geometry.tiles)) expect(inside(slot, a, b), `${route.id} crosses a tile`).toBe(false);
        if (route.inner || ends[0].box === ends[1].box) continue;
        const horizontal = Math.abs(a.y - b.y) < EPSILON;
        const mine = ends.filter((slot) => slot.box === leaf);
        const inRow = mine.some((slot) => (horizontal ? a.y >= slot.y - EPSILON && a.y <= slot.y + slot.height + EPSILON : a.x >= slot.x - EPSILON && a.x <= slot.x + slot.width + EPSILON));
        const pad = MAP_GRID.padding;
        const inPadding = !inside({ x: rect.x + pad, y: rect.y + pad, width: rect.width - 2 * pad, height: rect.height - 2 * pad }, a, b);
        expect(inRow || inPadding, `${route.id} runs in ${leaf} outside its tile's row and the padding`).toBe(true);
      }
    }
  }
}

describe("mapLinks", () => {
  const lines = linesOf(inbox());

  it("lifts, drops and keys the support inbox's links", () => {
    expect(lines.map((one) => one.id)).toEqual(["p1>f2:uses", "f2>p3:reads", "p4>p3:uses", "p4>c5:uses", "c5>k6:tests", "p3>a7:uses", "t8>a7:uses", "a7>r9:makes"]);
    expect(lineOf(lines, "a7>r9:makes").sentences).toEqual(["Support inbox comes from Agent 7"]);
  });

  it("1 to 2 is an inner drop line, 6 to 5 is dashed, 4 to 3 is routed", () => {
    expect(lineOf(lines, "p1>f2:uses").inner).toBe(true);
    expect(lineOf(lines, "c5>k6:tests")).toMatchObject({ dashed: true, inner: true });
    expect(lineOf(lines, "p4>p3:uses")).toMatchObject({ dashed: false, inner: false });
    // 8 and 7 sit side by side in an Across box: their slots touch too.
    expect(lineOf(lines, "t8>a7:uses").inner).toBe(true);
  });

  it("merges links between the same two tiles, keeping every sentence", () => {
    const steps = fixture.steps.map((step) => (step.id === "p3" ? { ...step, uses: [...step.uses, { kind: "tool" as const, node_id: "p4" }] } : step));
    const merged = mapLinks(steps, [], inbox());
    const both = merged.filter((one) => one.from === "p4" && one.to === "p3");
    expect(both).toHaveLength(1);
    expect(both[0].sentences).toHaveLength(1);
    // A tool use of the same tile is the same `uses` link, so `tileLinksOf` already folds it; a check's test is a second verb.
    const tested = fixture.steps.map((step) => (step.id === "k6" ? { ...step, uses: [...step.uses, { kind: "file" as const, node_id: "c5" }] } : step));
    const two = lineOf(mapLinks(tested, [], inbox()), "c5>k6:tests");
    expect(two.linkIds).toEqual(["c5>k6:tests", "c5>k6:reads"]);
    expect(two.sentences).toEqual(["Check 6 tests Code 5", "Check 6 reads Code 5"]);
    expect(two.label).toBe("Check 6 tests Code 5. Check 6 reads Code 5.");
    expect(two.dashed).toBe(false);
  });

  it("drops links with an end that isn't placed, and lifts a child's links to its tile", () => {
    const fewer = inbox({ root: split("m-root", "down", [box("m-s1", ["p1", "f2", "p3"]), box("m-s3", ["a7", "t8"])]) });
    expect(mapLinks(fixture.steps, [], fewer).map((one) => one.id)).toEqual(["p1>f2:uses", "f2>p3:reads", "p3>a7:uses", "t8>a7:uses"]);
    const fifty = linesOf(fiftyLayout(), "fiftyTiles");
    expect(fifty.every((one) => !one.from.includes(".") && !one.to.includes("."))).toBe(true);
  });

  it("hidden lines are counted and not routed", () => {
    const map = inbox({ hiddenLinks: ["p4>p3:uses", "c5>k6:tests"] });
    const lines = linesOf(map);
    expect(hiddenCount(lines)).toBe(2);
    expect(hiddenCount(linesOf(inbox()))).toBe(0);
    const routes = routeLines(geometryOf(map, INBOX), lines, map);
    expect(routes.map((route) => route.id)).not.toContain("p4>p3:uses");
    expect(routes.map((route) => route.id)).not.toContain("c5>k6:tests");
    expect(routes).toHaveLength(lines.length - 2);
  });
});

describe("routeLines on the support inbox", () => {
  const map = inbox();
  const geometry = geometryOf(map, INBOX);
  const routes = routeLines(geometry, linesOf(map), map);

  it("routes every visible line", () => {
    expect(routes.map((route) => route.id)).toEqual(linesOf(map).map((one) => one.id));
  });

  it("4 to 3 runs through the middle gutter, out of 4's left and into 3's right", () => {
    const middle = geometry.gutters.find((gutter) => gutter.splitId === "m-a-row") as MapGeometry["gutters"][number];
    const route = routeOf(routes, "p4>p3:uses");
    expect(route).toMatchObject({ fromSide: "left", toSide: "right" });
    const vertical = segments(route.points).filter(([a, b]) => Math.abs(a.x - b.x) < EPSILON && Math.abs(a.y - b.y) > EPSILON);
    expect(vertical).toHaveLength(1);
    expect(vertical[0][0].x).toBeCloseTo(middle.x + middle.width / 2);
    expect(route.points[0]).toEqual({ x: geometry.tiles.p4.x, y: geometry.tiles.p4.y + geometry.tiles.p4.height / 2 });
    expect(route.points[route.points.length - 1]).toEqual({ x: geometry.tiles.p3.x + geometry.tiles.p3.width, y: geometry.tiles.p3.y + geometry.tiles.p3.height / 2 });
  });

  it("1 to 2 is a straight drop between the two slots; 3 to 7 leaves the bottom and enters the top", () => {
    const drop = routeOf(routes, "p1>f2:uses");
    expect(drop.points).toHaveLength(2);
    expect(drop.points[0].x).toBe(drop.points[1].x);
    expect(drop.points[0].y).toBe(geometry.tiles.p1.y + geometry.tiles.p1.height);
    expect(drop.points[1].y).toBe(geometry.tiles.f2.y);
    expect(routeOf(routes, "p3>a7:uses")).toMatchObject({ fromSide: "bottom", toSide: "top" });
    expect(routeOf(routes, "c5>k6:tests").dashed).toBe(true);
  });

  it("no segment is diagonal and no route crosses a box", () => {
    expectRightAngles(routes);
    expectClearOfBoxes(geometry, routes);
    const bare = inboxBare();
    const bareGeometry = geometryOf(bare, INBOX);
    const bareRoutes = routeLines(bareGeometry, linesOf(bare), bare);
    expectRightAngles(bareRoutes);
    expectClearOfBoxes(bareGeometry, bareRoutes);
  });
});

describe("routing rules", () => {
  const measure = measureFor("supportInbox");

  it("three lines through one gutter sit 6 px apart, centred", () => {
    const map = layout(split("root", "across", [box("left", ["a", "b", "c", "d"]), box("right", ["w", "x", "y", "z"])]));
    const geometry = geometryOf(map, measure);
    const gutter = geometry.gutters[0];
    const centre = gutter.x + gutter.width / 2;
    const routes = routeLines(geometry, [line("a", "z"), line("b", "z"), line("c", "z")], map);
    expect(routes).toHaveLength(3);
    expectRightAngles(routes);
    expectClearOfBoxes(geometry, routes);
    const xs = routes.map((route) => segments(route.points).find(([p, q]) => Math.abs(p.x - q.x) < EPSILON && p.x > gutter.x && p.x < gutter.x + gutter.width)?.[0].x as number);
    expect([...xs].sort((p, q) => p - q)).toEqual([centre - LANE_SPACING, centre, centre + LANE_SPACING]);
    // The line that turns off first (from c, the lowest) keeps the lane nearest its tile: none of them cross.
    expect(xs[2]).toBe(centre - LANE_SPACING);
    // They enter z side by side too, centred on its middle.
    const ends = routes.map((route) => route.points[route.points.length - 1].y).sort((p, q) => p - q);
    const middle = geometry.tiles.z.y + geometry.tiles.z.height / 2;
    expect(ends).toEqual([middle - LANE_SPACING, middle, middle + LANE_SPACING]);
  });

  it("linkGutters moves a line's middle segment to the chosen gutter, and a gutter that's gone is ignored", () => {
    const root = split("root", "across", [box("L", ["t1"]), split("mid", "down", [box("M1", ["m1"]), box("M2", ["m2"]), box("M3", ["m3"])]), box("R", ["t2"])]);
    const plain = layout(root);
    const geometry = geometryOf(plain, measure);
    const index = (at: number) => geometry.gutters.findIndex((gutter) => gutter.splitId === "mid" && gutter.index === at);
    const centreOf = (at: number) => geometry.gutters[index(at)].y + MAP_GRID.gutter / 2;
    const runsAt = (route: MapRoute, y: number) => segments(route.points).some(([a, b]) => Math.abs(a.y - y) < EPSILON && Math.abs(b.y - y) < EPSILON && Math.abs(a.x - b.x) > EPSILON);
    const one = [line("t1", "t2")];

    const before = routeLines(geometry, one, plain)[0];
    expect(runsAt(before, centreOf(0))).toBe(true);
    expect(runsAt(before, centreOf(1))).toBe(false);

    const moved = layout(root, { linkGutters: { "t1>t2:uses": index(1) } });
    const after = routeLines(geometryOf(moved, measure), one, moved)[0];
    expect(runsAt(after, centreOf(1))).toBe(true);
    expect(runsAt(after, centreOf(0))).toBe(false);
    expectRightAngles([after]);
    expectClearOfBoxes(geometry, [after]);

    const gone = layout(root, { linkGutters: { "t1>t2:uses": 99 } });
    expect(routeLines(geometryOf(gone, measure), one, gone)[0].points).toEqual(before.points);
  });

  it("a middle tile of a Stack leaves from the side, and two tiles of one box that don't touch use its padding", () => {
    const map = layout(split("root", "down", [split("row", "across", [box("A", ["a1", "a2", "a3"]), box("B", ["b1"])]), box("C", ["c1"])]));
    const geometry = geometryOf(map, measure);
    const routes = routeLines(geometry, [line("a2", "c1"), line("a1", "a3")], map);
    expect(routeOf(routes, "a2>c1:uses").fromSide).toBe("right");
    expect(routeOf(routes, "a2>c1:uses").toSide).toBe("top");
    const padding = routeOf(routes, "a1>a3:uses");
    expect(padding).toMatchObject({ fromSide: "right", toSide: "right" });
    const lane = geometry.nodes.A.x + geometry.nodes.A.width - MAP_GRID.padding / 2;
    const xs = padding.points.map((point) => point.x);
    expect([xs[0], xs[3]]).toEqual([geometry.tiles.a1.x + geometry.tiles.a1.width, geometry.tiles.a3.x + geometry.tiles.a3.width]);
    // In the padding lane. MS-08b's tidy pass can take a2's line along the same lane, and bundling then sets the two apart.
    expect(xs[1]).toBe(xs[2]);
    expect(Math.abs(xs[1] - lane)).toBeLessThanOrEqual(LANE_SPACING / 2);
    expectRightAngles(routes);
    expectClearOfBoxes(geometry, routes);
  });

  it("a tile with no slot is left out", () => {
    const map = inbox({ root: split("m-root", "down", [box("m-s1", ["p1", "f2", "p3"], { collapsed: true }), box("m-s3", ["a7", "t8"])]) });
    const routes = routeLines(geometryOf(map, INBOX), linesOf(map), map);
    expect(routes.map((route) => route.id)).toEqual(["t8>a7:uses"]);
  });
});

describe("the 50-tile build", () => {
  it("routes every line in under 30 ms", () => {
    const map = fiftyLayout();
    const geometry = geometryOf(map, measureFor("fiftyTiles"));
    const lines = linesOf(map, "fiftyTiles");
    const once = routeLines(geometry, lines, map);
    expect(once.map((route) => route.id)).toEqual(lines.map((one) => one.id));
    expect(once.filter((route) => !route.inner).length).toBeGreaterThan(5);
    expectRightAngles(once);
    expectClearOfBoxes(geometry, once);
    const runs = 20;
    const started = performance.now();
    // A fresh geometry object each run: MS-08b caches routes by geometry, and the number is the routing's.
    const fresh = Array.from({ length: runs }, () => ({ ...geometry }));
    for (let run = 0; run < runs; run += 1) routeLines(fresh[run], lines, map);
    const each = (performance.now() - started) / runs;
    // eslint-disable-next-line no-console -- the prompt asks for the number in the report
    console.info(`MS-04 routeLines, 50 tiles, ${lines.length} lines: ${each.toFixed(2)} ms per run over ${runs} runs`);
    expect(each).toBeLessThan(30);
  });
});

/* ── MS-08b Part 1: no line ever ends at nothing ── */

describe("a line is drawn only when both its ends are drawn", () => {
  /** Every route's first and last points lie on the edge of a drawn tile's slot: its own two ends. */
  function expectEndsOnDrawnSlots(geometry: MapGeometry, routes: readonly MapRoute[], drawn: ReadonlySet<string>) {
    const onEdge = (point: Point, rect: Rect) => {
      const inX = point.x >= rect.x - EPSILON && point.x <= rect.x + rect.width + EPSILON;
      const inY = point.y >= rect.y - EPSILON && point.y <= rect.y + rect.height + EPSILON;
      return ((Math.abs(point.x - rect.x) < EPSILON || Math.abs(point.x - rect.x - rect.width) < EPSILON) && inY) || ((Math.abs(point.y - rect.y) < EPSILON || Math.abs(point.y - rect.y - rect.height) < EPSILON) && inX);
    };
    for (const route of routes) {
      expect(drawn.has(route.from) && drawn.has(route.to), `${route.id} has both ends drawn`).toBe(true);
      expect(onEdge(route.points[0], geometry.tiles[route.from]), `${route.id} starts on ${route.from}`).toBe(true);
      expect(onEdge(route.points[route.points.length - 1], geometry.tiles[route.to]), `${route.id} ends on ${route.to}`).toBe(true);
    }
  }
  const all = (geometry: MapGeometry) => new Set(Object.keys(geometry.tiles));

  it("a lifted box: none of its tiles' lines", () => {
    const map = inbox();
    const geometry = geometryOf(map, INBOX);
    const drawn = all(geometry);
    ["p1", "f2", "p3"].forEach((tile) => drawn.delete(tile));
    const routes = routeLines(geometry, linesOf(map), map, { drawn });
    expect(routes.some((route) => ["p1", "f2", "p3"].includes(route.from) || ["p1", "f2", "p3"].includes(route.to))).toBe(false);
    expect(routes.some((route) => route.id === "c5>k6:tests")).toBe(true);
    expectEndsOnDrawnSlots(geometry, routes, drawn);
  });

  it("a collapsed box: its tiles have no slot, so none of their lines", () => {
    const map = inbox();
    const collapsed: MapLayout = { ...map, root: JSON.parse(JSON.stringify(map.root).replace('"id":"m-s2"', '"id":"m-s2","collapsed":true')) };
    const geometry = geometryOf(collapsed, INBOX);
    expect(geometry.tiles.c5).toBeUndefined();
    const routes = routeLines(geometry, linesOf(collapsed), collapsed);
    expect(routes.some((route) => ["p4", "c5", "k6"].includes(route.from) || ["p4", "c5", "k6"].includes(route.to))).toBe(false);
    expectEndsOnDrawnSlots(geometry, routes, all(geometry));
  });

  it("a tile outside the drawn range: none of its lines", () => {
    const map = inbox();
    const geometry = geometryOf(map, INBOX);
    const drawn = all(geometry);
    drawn.delete("a7");
    const routes = routeLines(geometry, linesOf(map), map, { drawn });
    expect(routes.some((route) => route.from === "a7" || route.to === "a7")).toBe(false);
    expectEndsOnDrawnSlots(geometry, routes, drawn);
  });

  it("a tile removed from the build: no line reaches its place", () => {
    const removed = mapSandboxFixture("removedTile");
    const map = { ...inboxBare(), root: split("m-root", "down", [box("m-x", removed.steps.map((step) => step.id).concat("q-gone"))]) };
    const geometry = geometryOf(map, INBOX);
    const routes = routeLines(geometry, mapLinks(removed.steps, removed.files, map, removed.results), map);
    expect(routes.some((route) => route.from === "q-gone" || route.to === "q-gone")).toBe(false);
    const drawn = all(geometry);
    drawn.delete("q-gone");
    expectEndsOnDrawnSlots(geometry, routes, drawn);
  });

  it("routes once per layout: the same geometry, lines and drawn set give the same routes", () => {
    const map = inbox();
    const geometry = geometryOf(map, INBOX);
    const lines = linesOf(map);
    expect(routeLines(geometry, lines, map)).toBe(routeLines(geometry, linesOf(map), map));
    expect(routeLines(geometry, lines, map, { drawn: new Set(["p1"]) })).not.toBe(routeLines(geometry, lines, map));
  });
});

/* ── MS-08b Part 3: tidier lines after any change ── */

describe("tidier lines after any change", () => {
  const fifty = mapSandboxFixture("fiftyTiles");
  const facts = orderFacts(fifty.steps, fifty.groups, fifty.files, fifty.results);
  const measure = measureFor("fiftyTiles");
  const routesOf = (map: MapLayout, tidy = true) => routeLines(geometryOf(map, measure), linesOf(map, "fiftyTiles"), map, { tidy });
  /** A seeded generator: the same moves every run. */
  const seeded = (seed: number) => {
    let state = seed >>> 0;
    return () => (state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  };
  /** 50 random allowed moves of boxes and tiles, each layout kept. */
  const walk = (() => {
    const random = seeded(19);
    const out: { before: MapLayout; after: MapLayout; moved: string[] }[] = [];
    let map = fiftyLayout();
    for (let round = 0; round < 200 && out.length < 50; round += 1) {
      const all = boxes(map);
      const one = all[Math.floor(random() * all.length)];
      const tile = random() < 0.4 && one.tiles.length > 1 ? one.tiles[Math.floor(random() * one.tiles.length)] : null;
      const allowed = allowedDrops(map, measure, facts, tile ? { tile } : { box: one.id }).filter((drop) => drop.allowed);
      if (!allowed.length) continue;
      const next = allowed[Math.floor(random() * allowed.length)].result as MapLayout;
      out.push({ before: map, after: next, moved: tile ? [tile] : one.tiles });
      map = next;
    }
    return out;
  })();

  it("50 random allowed moves: never more crossings than routing the same layout from scratch with no tidy pass", () => {
    expect(walk).toHaveLength(50);
    let removed = 0;
    /** Moves where lines the move didn't touch gained crossings (the gutters moved under them): reported, not refused. */
    let beyondOwn = 0;
    for (const { before, after, moved } of walk) {
      const tidied = routesOf(after);
      const plain = routesOf(after, false);
      expect(crossingCount(tidied)).toBeLessThanOrEqual(crossingCount(plain));
      removed += crossingCount(plain) - crossingCount(tidied);
      // What the move's own lines cross is what the move needs; every other crossing is no more than before it.
      const own = (route: MapRoute) => moved.includes(route.from) || moved.includes(route.to);
      const ownCrossings = tidied.filter(own).reduce((sum, route) => sum + tidied.filter((other) => other !== route && !own(other)).reduce((n, other) => n + crossingsBetween(route.points, other.points), 0), 0);
      if (crossingCount(tidied) > crossingCount(routesOf(before)) + ownCrossings + crossingCount(tidied.filter(own))) beyondOwn += 1;
    }
    // eslint-disable-next-line no-console -- the prompt asks for the numbers in the report
    console.info(`MS-08b tidy, 50 random moves on 50 tiles: ${removed} crossings removed against plain routing; ${beyondOwn} moves added crossings beyond their own lines'`);
  });

  it("tidies within MS-04's 30 ms on the 50-tile build, after shuffling too", () => {
    const layouts = [fiftyLayout(), ...walk.filter((_, at) => at % 10 === 9).map((step) => step.after)];
    let worst = 0;
    for (const map of layouts) {
      const geometry = geometryOf(map, measure);
      const lines = linesOf(map, "fiftyTiles");
      const runs = 5;
      const fresh = Array.from({ length: runs }, () => ({ ...geometry }));
      const started = performance.now();
      for (let run = 0; run < runs; run += 1) routeLines(fresh[run], lines, map);
      worst = Math.max(worst, (performance.now() - started) / runs);
    }
    // eslint-disable-next-line no-console -- the prompt asks for the number in the report
    console.info(`MS-08b routeLines with the tidy pass, 50 tiles, worst of ${layouts.length} layouts: ${worst.toFixed(2)} ms`);
    expect(worst).toBeLessThan(30);
  });

  it("short links inside a box stay short: an inner line is one drop, the same with or without the tidy pass", () => {
    for (const { after } of walk.slice(0, 20)) {
      const tidied = routesOf(after);
      const plain = routesOf(after, false);
      for (const route of tidied.filter((one) => one.inner)) {
        expect(route.points).toHaveLength(2);
        expect(route.points).toEqual(plain.find((one) => one.id === route.id)?.points);
      }
    }
  });

  it("parallel lines keep apart along shared gutters after every change: no two lines share a stretch at one place", () => {
    for (const { after } of walk.slice(0, 20)) {
      const runs = routesOf(after).flatMap((route) => segments(route.points).map(([a, b]) => ({ id: route.id, a, b })));
      for (let i = 0; i < runs.length; i += 1) {
        for (let j = i + 1; j < runs.length; j += 1) {
          const [p, q] = [runs[i], runs[j]];
          if (p.id === q.id) continue;
          const vertical = (r: typeof p) => Math.abs(r.a.x - r.b.x) < EPSILON && Math.abs(r.a.y - r.b.y) > EPSILON;
          const horizontal = (r: typeof p) => Math.abs(r.a.y - r.b.y) < EPSILON && Math.abs(r.a.x - r.b.x) > EPSILON;
          if (vertical(p) && vertical(q) && Math.abs(p.a.x - q.a.x) < EPSILON) {
            const shared = Math.min(Math.max(p.a.y, p.b.y), Math.max(q.a.y, q.b.y)) - Math.max(Math.min(p.a.y, p.b.y), Math.min(q.a.y, q.b.y));
            expect(shared, `${p.id} and ${q.id} share a vertical stretch`).toBeLessThanOrEqual(EPSILON);
          }
          if (horizontal(p) && horizontal(q) && Math.abs(p.a.y - q.a.y) < EPSILON) {
            const shared = Math.min(Math.max(p.a.x, p.b.x), Math.max(q.a.x, q.b.x)) - Math.max(Math.min(p.a.x, p.b.x), Math.min(q.a.x, q.b.x));
            expect(shared, `${p.id} and ${q.id} share a horizontal stretch`).toBeLessThanOrEqual(EPSILON);
          }
        }
      }
    }
  });
});

/* ── MS-08b Part 5 and 6: labels, styles, words ── */

describe("label placement", () => {
  const chip = (text: string) => ({ width: Math.ceil(text.length * 6.4 + 12), height: 18 });
  /** A label on every line: none overlaps a box, a tile, another label or a tab, unless it is a fallback with its leader. */
  function check(map: MapLayout, name: "supportInbox" | "fiftyTiles", tabs: Rect[] = []) {
    const geometry = geometryOf(map, name === "fiftyTiles" ? measureFor("fiftyTiles") : INBOX);
    const routes = routeLines(geometry, linesOf(map, name), map);
    const places = placeLabels(routes.map((route, at) => ({ id: route.id, points: route.points, ...chip(`label ${at} for this line`) })), geometry, tabs);
    expect(places).toHaveLength(routes.length);
    const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    const solid = [...geometry.leaves.map((id) => geometry.nodes[id]), ...Object.values(geometry.tiles), ...tabs];
    for (const place of places) {
      // A fallback (no clear gutter stretch) is drawn all the same: nothing is hidden.
      if (place.fallback) continue;
      expect(solid.some((rect) => overlaps(place, rect)), `${place.id} overlaps a box, tile or tab`).toBe(false);
      expect(places.some((other) => other !== place && !other.fallback && overlaps(place, other)), `${place.id} overlaps a label`).toBe(false);
      expect(place.x >= 0 && place.y >= 0 && place.x + place.width <= geometry.width && place.y + place.height <= geometry.height).toBe(true);
    }
    return places;
  }

  it("support inbox: every label clear of boxes, tiles, labels and tabs, or a fallback", () => {
    const places = check(inbox(), "supportInbox", [{ x: 12, y: -9, width: 120, height: 18 }]);
    expect(places.some((place) => !place.fallback)).toBe(true);
  });

  it("50 tiles: every label clear, or a fallback; an inner line's label straddles its gap; one too wide for anywhere has a leader", () => {
    const places = check(fiftyLayout(), "fiftyTiles");
    expect(places.filter((place) => !place.fallback).length).toBeGreaterThan(0);
    // A label too long for any gutter: the fallback with its leader.
    const map = inbox();
    const geometry = geometryOf(map, INBOX);
    const routes = routeLines(geometry, linesOf(map), map);
    const [wide] = placeLabels([{ id: routes[0].id, points: routes[0].points, width: geometry.width + 10, height: 18 }], geometry);
    // A short drop between two tiles of one box straddles their gap, beside its line: it covers no more than a few px of a tile.
    const inner = routes.find((route) => route.inner) as MapRoute;
    const [beside] = placeLabels([{ id: inner.id, points: inner.points, width: 80, height: 18 }], geometry);
    expect(beside.fallback).toBe(true);
    const coveredOf = (rect: Rect) => Math.max(0, Math.min(beside.y + beside.height, rect.y + rect.height) - Math.max(beside.y, rect.y)) * (Math.min(beside.x + beside.width, rect.x + rect.width) > Math.max(beside.x, rect.x) ? 1 : 0);
    const gap = Math.abs(inner.points[1].y - inner.points[0].y);
    expect(Object.values(geometry.tiles).reduce((sum, rect) => sum + coveredOf(rect), 0)).toBeLessThanOrEqual(Math.max(0, 18 - gap) + 0.01);
    expect(wide.fallback).toBe(true);
    // Nowhere clear and the middle covered: by the line's start, joined to it by a leader.
    const boxOnly = { leaves: ["b"], nodes: { b: { x: 0, y: 0, width: 300, height: 300 } }, width: 300, height: 300 };
    const [led] = placeLabels([{ id: "z", points: [{ x: 100, y: 100 }, { x: 100, y: 200 }], width: 95, height: 18 }], boxOnly, [{ x: 90, y: 0, width: 210, height: 300 }]);
    expect(led.fallback).toBe(true);
    expect(led.leader?.[0]).toEqual({ x: 100, y: 100 });
  });

  it("a label on a horizontal stretch is centred across the line, never turned", () => {
    const geometry = { leaves: [], nodes: {}, width: 400, height: 200 };
    const [place] = placeLabels([{ id: "x", points: [{ x: 0, y: 100 }, { x: 400, y: 100 }], width: 60, height: 18 }], geometry);
    expect(place).toMatchObject({ x: 170, y: 91, width: 60, height: 18, fallback: false });
    const [beside] = placeLabels([{ id: "y", points: [{ x: 100, y: 0 }, { x: 100, y: 200 }], width: 60, height: 18 }], geometry);
    expect(beside.x).toBe(104);
    expect(beside.height).toBe(18);
  });
});

describe("styles and words", () => {
  const nameOf = (tile: string) => ({ p3: "Prompt 3", p4: "Prompt 4", a7: "Agent 7", f2: "File 2" })[tile] ?? tile;
  it("a line's style is found by its id or any link merged into it", () => {
    const one = line("p4", "p3", { linkIds: ["p4>p3:uses", "p4>p3:reads"] });
    expect(styleOfLine({ "p4>p3:reads": { label: "feeds the rules" } }, one)).toEqual({ label: "feeds the rules" });
    expect(styleOfLine({}, one)).toEqual({});
  });
  it("lines become words on a tile; a label joins its line's sentence", () => {
    const lines = mapLinks(fixture.steps, fixture.files, inbox(), fixture.results);
    const id = (lines.find((each) => each.from === "p4" && each.to === "p3") as MapLine).id;
    const words = lineWords(lines, { [id]: { label: "feeds the rules" } }, "p3", nameOf);
    expect(words).toContain("Uses Prompt 4: feeds the rules");
    expect(words).toContain("Agent 7 uses Prompt 3");
    expect(words).toContain("Reads File 2");
  });
  it("styles of links the build no longer has are dropped; the layout is kept when none are", () => {
    const ids = linkIdsOf(fixture.steps, fixture.files, fixture.results);
    const kept = { lineStyles: { [[...ids][0]]: { color: "green" as const } } };
    expect(pruneLineStyles(kept, ids)).toBe(kept);
    expect(pruneLineStyles({ lineStyles: { ...kept.lineStyles, "gone>x:uses": { width: 3 as const } } }, ids).lineStyles).toEqual(kept.lineStyles);
  });
});
