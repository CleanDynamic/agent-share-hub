// MS-09 — the pure sums: which regions draw a frame (the drawing rule), what Frame does, outlines, a frame moving whole.

import { describe, expect, it } from "vitest";

import { mapSandboxFixture } from "@/dev/fixtures/mapSandbox";

import { geometryOf } from "./mapGeometry";
import { boxes, drawnFrames, mapLayoutRefusal, nodeById, openRegion, setExplanation, type MapLayout, type MapNode } from "./mapLayout";
import { outlineOf, OUTLINE_OUT } from "./mapLines";
import { allowedDrops, orderFacts } from "./mapOrder";
import { MAP_REGION_COPY, boxesOf, framePlan, regionFor, type RegionFacts } from "./mapRegions";
import { box, INBOX, layout, region, split } from "./mapSandboxTestSupport";
import { startFromBuild } from "./mapStart";

function setup(name: "supportInbox" | "fiftyTiles") {
  const fixture = mapSandboxFixture(name);
  const facts = orderFacts(fixture.steps, fixture.groups, fixture.files, fixture.results);
  const start = startFromBuild(fixture.steps, fixture.groups, fixture.making, fixture.results);
  const parts = new Map<string, string>();
  const meta = fixture.making.sessions_meta as Record<string, { workstream?: string }>;
  Object.entries(meta ?? {}).forEach(([key, each]) => each.workstream && parts.set(key, each.workstream));
  if (name === "supportInbox") {
    parts.set("typed-s1", "ws-a");
    parts.set("typed-s2", "ws-a");
    parts.set("typed-s3", "ws-b");
  }
  const owner = (tile: string) => facts.sessionOf.get(tile) ?? (tile === "r9" ? "typed-s3" : tile === "r50" ? "typed-f8" : undefined);
  const regionFacts: RegionFacts = { sessionOf: owner, partOf: (session) => parts.get(session), sessionName: (key) => facts.sessionName.get(key) ?? key, partName: (key) => (key === "ws-a" ? "Part A" : key === "ws-b" ? "Part B" : key) };
  return { fixture, facts, start, regionFacts };
}

/** The drawing rule, asserted on one layout. */
function drawingRule(root: MapLayout) {
  const { frames, heads } = drawnFrames(root);
  for (const frame of frames) {
    expect(frame.regions.length).toBeLessThanOrEqual(2);
    for (const one of frame.regions) {
      if ("session" in one.of) expect(boxes({ root: one }).length).toBeGreaterThan(1);
    }
    const names = frame.regions.map((one) => ("part" in one.of ? one.of.part : one.of.session));
    expect(new Set(names).size).toBe(names.length);
  }
  // A session region holding one box has no frame: that box stands for it.
  for (const id of Object.values(heads)) expect(frames.some((frame) => frame.regions.some((one) => one.id === id))).toBe(false);
  // Nesting: no more than two drawn frames inside one another.
  const depth = (id: string, at = 0): number => {
    const node = nodeById(root, id) as MapNode;
    const inner = frames.filter((frame) => frame.id !== id && frame.regions.every((one) => nodeById({ root: node }, one.id)));
    return inner.length ? Math.max(...inner.map((frame) => depth(frame.id, at + 1))) : at + 1;
  };
  for (const frame of frames) expect(depth(frame.id)).toBeLessThanOrEqual(2);
}

describe("the drawing rule", () => {
  it.each(["supportInbox", "fiftyTiles"] as const)("holds on the plain arrangement of %s, and after opening every frame one at a time", (name) => {
    const { start } = setup(name);
    drawingRule(start);
    const ids: string[] = [];
    const walk = (node: MapNode) => {
      if (node.kind === "region") ids.push(node.id);
      if (node.kind === "split") node.children.forEach(walk);
      if (node.kind === "region") walk(node.child);
    };
    walk(start.root);
    let now = start;
    for (const id of ids) {
      const opened = openRegion(now, id);
      expect(opened.ok).toBe(true);
      if (opened.ok) now = opened.layout;
      drawingRule(now);
      expect(mapLayoutRefusal(now)).toBeNull();
    }
  });

  it("supportInbox: Part B and S3 share one tab; S1 and S2 draw no frame of their own", () => {
    const { start } = setup("supportInbox");
    const { frames } = drawnFrames(start);
    expect(frames.map((frame) => frame.regions.map((one) => one.id))).toEqual([["m-part-ws-a"], ["m-part-ws-b", "m-session-typed-s3"]]);
  });
});

describe("Frame", () => {
  it("wraps a session's boxes at once when they already form a rectangle, and the drawing rule still holds", () => {
    const { start, regionFacts } = setup("supportInbox");
    const opened = openRegion(start, "m-session-typed-s3");
    if (!opened.ok) throw new Error("open");
    expect(regionFor(opened.layout, { session: "typed-s3" })).toBeNull();
    const plan = framePlan(opened.layout, { session: "typed-s3" }, regionFacts);
    expect(plan.kind).toBe("now");
    if (plan.kind === "now") {
      expect(regionFor(plan.layout, { session: "typed-s3" })).not.toBeNull();
      drawingRule(plan.layout);
    }
  });

  it("a session with one box is framed (the region exists) but draws no frame", () => {
    const { start, regionFacts } = setup("supportInbox");
    const opened = openRegion(start, "m-session-typed-s1");
    if (!opened.ok) throw new Error("open");
    const plan = framePlan(opened.layout, { session: "typed-s1" }, regionFacts);
    if (plan.kind !== "now") throw new Error(plan.kind);
    expect(regionFor(plan.layout, { session: "typed-s1" })).not.toBeNull();
    expect(drawnFrames(plan.layout).frames.some((frame) => frame.regions.some((one) => "session" in one.of && one.of.session === "typed-s1"))).toBe(false);
  });

  it("boxes that aren't a rectangle give a proposal that moves the fewest boxes", () => {
    const { regionFacts } = setup("supportInbox");
    // S1's box, then S3's, then S2's: S3's box sits between S1's and S2's boxes in Part A's run.
    const mixed = layout(split("root", "across", [box("a", ["p1", "f2", "p3"]), box("x", ["a7", "t8"]), box("b", ["p4", "c5", "k6"])]));
    const plan = framePlan(mixed, { session: "typed-s2" }, regionFacts);
    expect(plan.kind).toBe("now");
    const apart = layout(split("root", "across", [box("a", ["p1"]), box("x", ["a7"]), box("b", ["p2"]), box("c", ["p3"])]));
    const same: RegionFacts = { ...regionFacts, sessionOf: (tile) => (tile === "a7" ? "typed-s3" : "typed-s1") };
    const before = JSON.stringify(apart);
    const proposed = framePlan(apart, { session: "typed-s1" }, same);
    expect(JSON.stringify(apart)).toBe(before);
    if (proposed.kind !== "proposal") throw new Error(proposed.kind);
    expect(proposed.moved).toBe(1);
    expect(boxes(proposed.layout).map((one) => one.id)).toEqual(["a", "b", "c", "x"]);
    expect(regionFor(proposed.layout, { session: "typed-s1" })).not.toBeNull();
  });

  it("a part frame is refused, naming the session in the way, when another part's framed session sits inside it", () => {
    const { regionFacts } = setup("supportInbox");
    const inside = layout(
      split("root", "across", [
        region("r1", { session: "typed-s1" }, box("a", ["p1", "f2", "p3"])),
        region("r3", { session: "typed-s3" }, box("x", ["a7", "t8"])),
        region("r2", { session: "typed-s2" }, box("b", ["p4", "c5", "k6"])),
      ]),
    );
    const plan = framePlan(inside, { part: "ws-a" }, regionFacts);
    expect(plan).toEqual({ kind: "refused", reason: MAP_REGION_COPY.inTheWay("Part A", "Session 3") });
  });

  it("a part holding only whole sessions frames at once", () => {
    const { start, regionFacts } = setup("supportInbox");
    const opened = openRegion(start, "m-part-ws-a");
    if (!opened.ok) throw new Error("open");
    const plan = framePlan(opened.layout, { part: "ws-a" }, regionFacts);
    expect(plan.kind).toBe("now");
  });

  it("names a part or session with no box on the map", () => {
    const { start, regionFacts } = setup("supportInbox");
    expect(framePlan(start, { session: "nothing" }, regionFacts)).toEqual({ kind: "refused", reason: MAP_REGION_COPY.none("nothing") });
  });
});

describe("a frame moves whole", () => {
  it("allowedDrops accepts a region id: its own boxes are no place, every result is whole and sound", () => {
    const { start, facts, fixture } = setup("supportInbox");
    const drops = allowedDrops(start, INBOX, facts, { box: "m-part-ws-b" });
    expect(drops.length).toBeGreaterThan(0);
    const mine = new Set(boxes({ root: nodeById(start, "m-part-ws-b") as MapNode }).map((one) => one.id));
    expect(drops.some((drop) => mine.has(drop.target))).toBe(false);
    for (const drop of drops.filter((each) => each.allowed)) {
      expect(mapLayoutRefusal(drop.result as MapLayout)).toBeNull();
      expect(boxes(drop.result as MapLayout).flatMap((one) => one.tiles).sort()).toEqual(boxes(start).flatMap((one) => one.tiles).sort());
      expect(nodeById(drop.result as MapLayout, "m-part-ws-b")).not.toBeNull();
    }
    expect(fixture.steps.length).toBe(8);
  });

  it("Part B can't go above Part A: Agent 7 uses Prompt 3", () => {
    const { start, facts } = setup("supportInbox");
    const above = allowedDrops(start, INBOX, facts, { box: "m-part-ws-b" }).find((drop) => drop.target === "m-box-typed-s1" && drop.side === "top");
    expect(above?.allowed).toBe(false);
    expect(above?.reason).toBeTruthy();
  });
});

describe("setExplanation", () => {
  it("sets, clears and refuses a frame's explanation", () => {
    const { start } = setup("supportInbox");
    const set = setExplanation(start, "m-part-ws-a", "Research");
    if (!set.ok) throw new Error("set");
    expect((nodeById(set.layout, "m-part-ws-a") as { explanation?: string }).explanation).toBe("Research");
    const cleared = setExplanation(set.layout, "m-part-ws-a", "");
    if (!cleared.ok) throw new Error("clear");
    expect("explanation" in (nodeById(cleared.layout, "m-part-ws-a") as object)).toBe(false);
    expect(setExplanation(start, "m-part-ws-a", "x".repeat(281)).ok).toBe(false);
    expect(setExplanation(start, "nope", "x").ok).toBe(false);
  });

  it("boxesOf finds a part's boxes through its sessions", () => {
    const { start, regionFacts } = setup("supportInbox");
    expect(boxesOf(start, { part: "ws-a" }, regionFacts).map((one) => one.id)).toEqual(["m-box-typed-s1", "m-box-typed-s2"]);
  });
});

/* ── outlines ── */

const rects = (list: Record<string, [number, number, number, number]>) => {
  const nodes = Object.fromEntries(Object.entries(list).map(([id, [x, y, width, height]]) => [id, { x, y, width, height }]));
  return { width: 960, height: 800, nodes, leaves: Object.keys(nodes), tiles: {}, notes: {}, gutters: [], edges: [], columnLines: [], narrow: {}, content: {} } as unknown as Parameters<typeof outlineOf>[0];
};
const diagonal = (points: { x: number; y: number }[], closed: boolean) => points.some((point, at) => {
  const next = points[closed ? (at + 1) % points.length : at + 1];
  return next && point.x !== next.x && point.y !== next.y;
});

describe("outlineOf", () => {
  it("two touching boxes give one right-angled loop, 8 px out, with no diagonal", () => {
    const geometry = rects({ a: [0, 0, 200, 100], b: [224, 0, 200, 100] });
    const line = outlineOf(geometry, ["a", "b"]);
    expect(line.loops).toHaveLength(1);
    expect(line.connectors).toHaveLength(0);
    const xs = line.loops[0].map((point) => point.x);
    const ys = line.loops[0].map((point) => point.y);
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([-OUTLINE_OUT, 424 + OUTLINE_OUT, -OUTLINE_OUT, 100 + OUTLINE_OUT]);
    expect(diagonal(line.loops[0], true)).toBe(false);
  });

  it("an L of three boxes is one loop with six corners", () => {
    const geometry = rects({ a: [0, 0, 200, 100], b: [224, 0, 200, 100], c: [0, 124, 200, 100] });
    const line = outlineOf(geometry, ["a", "b", "c"]);
    expect(line.loops).toHaveLength(1);
    expect(line.loops[0]).toHaveLength(6);
  });

  it("two boxes apart give two loops and a dashed connector through the gutter, never across a box", () => {
    const geometry = rects({ a: [0, 0, 200, 100], x: [224, 0, 200, 100], b: [0, 124, 200, 100] });
    const line = outlineOf(geometry, ["a", "b"]);
    // a and b are one gutter apart: they touch. Move b further down for a gap.
    expect(line.loops).toHaveLength(1);
    const far = rects({ a: [0, 0, 200, 100], b: [0, 300, 200, 100] });
    const apart = outlineOf(far, ["a", "b"]);
    expect(apart.loops).toHaveLength(2);
    expect(apart.connectors).toHaveLength(1);
    expect(diagonal(apart.connectors[0], false)).toBe(false);
    apart.loops.forEach((loop) => expect(diagonal(loop, true)).toBe(false));
  });

  it("no outline segment crosses a box, on the plain arrangement of both builds", () => {
    for (const name of ["supportInbox", "fiftyTiles"] as const) {
      const { start, fixture } = setup(name);
      const geometry = geometryOf(start, name === "supportInbox" ? INBOX : (setupMeasure(name)));
      const all = boxes(start);
      const keys = Object.values(fixture.making.sessions_meta as Record<string, unknown>).length ? Object.keys(fixture.making.sessions_meta as object) : [];
      for (const key of keys) {
        const mine = all.filter((one) => one.tiles.some((tile) => fixture.steps.find((step) => step.id === tile)?.session === key)).map((one) => one.id);
        const line = outlineOf(geometry, mine);
        for (const path of [...line.loops.map((loop) => [...loop, loop[0]]), ...line.connectors]) {
          path.forEach((point, at) => {
            if (at === 0) return;
            const from = path[at - 1];
            expect(from.x === point.x || from.y === point.y).toBe(true);
            for (const id of geometry.leaves) {
              const rect = geometry.nodes[id];
              const through = Math.max(from.x, point.x) > rect.x + 0.01 && Math.min(from.x, point.x) < rect.x + rect.width - 0.01 && Math.max(from.y, point.y) > rect.y + 0.01 && Math.min(from.y, point.y) < rect.y + rect.height - 0.01;
              expect(through).toBe(false);
            }
          });
        }
      }
    }
  });
});

import { measureFor } from "./mapSandboxTestSupport";
const setupMeasure = (name: "supportInbox" | "fiftyTiles") => measureFor(name);
