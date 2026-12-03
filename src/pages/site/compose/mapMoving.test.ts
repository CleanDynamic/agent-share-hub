// MS-08 Part 5 — the sums behind moving: places, what is under the pointer, the keys' order, and 200 random allowed drops on
// the 50-tile build that never break the order or place a tile twice. Drag start on the 50-tile build is timed and reported.

import { describe, expect, it } from "vitest";

import { mapSandboxFixture } from "@/dev/fixtures/mapSandbox";
import { geometryOf } from "@/lib/build/mapGeometry";
import { boxes, MAP_LAYOUT_COPY, mapLayoutRefusal, placedTiles, unplaceTile, type MapLayout } from "@/lib/build/mapLayout";
import { orderFacts, orderRefusal, type Drop } from "@/lib/build/mapOrder";
import { fiftyLayout, inbox, INBOX, measureFor } from "@/lib/build/mapSandboxTestSupport";

import { distanceToEdge, dropSentence, keyOrder, MAP_MOVING_COPY, placesFor, spotAt } from "./mapMoving";

const INBOX_FIXTURE = mapSandboxFixture("supportInbox");
const FACTS = orderFacts(INBOX_FIXTURE.steps, INBOX_FIXTURE.groups, INBOX_FIXTURE.files, INBOX_FIXTURE.results);
const find = (drops: Drop[], kind: Drop["kind"], target: string, side?: string) => drops.find((drop) => drop.kind === kind && drop.target === target && drop.side === side);

describe("placesFor", () => {
  it("a box: MS-03's drops, S1 below S3 refused, the swap with S2 allowed", () => {
    const places = placesFor(inbox(), INBOX, FACTS, { box: "m-s1" });
    expect(find(places, "swap", "m-s2")?.allowed).toBe(true);
    expect(find(places, "insert", "m-s3", "bottom")).toMatchObject({ allowed: false, reason: "Agent 7 uses Prompt 3, so it can't come before it." });
    expect(find(places, "swap", "m-s3")?.allowed).toBe(false);
  });

  it("a tile: boxes of other sessions are places, refused with why", () => {
    const places = placesFor(inbox(), INBOX, FACTS, { tile: "c5" });
    expect(find(places, "into", "m-s1")).toMatchObject({ allowed: false, reason: "Code 5 is in Session 2. This box holds Session 1." });
    expect(places.some((drop) => drop.target === "m-s1" && drop.allowed && drop.kind === "into")).toBe(false);
    // Its own box is no place to move into.
    expect(find(places, "into", "m-s2")).toBeUndefined();
  });

  it("a tile from Sources: into its session's boxes, their right and bottom quarters, every edge", () => {
    const out = unplaceTile(inbox(), "c5");
    if (out.ok === false) throw new Error(out.reason);
    const places = placesFor(out.layout, INBOX, FACTS, { source: "c5" });
    expect(find(places, "into", "m-s2")?.allowed).toBe(true);
    const split = find(places, "split", "m-s2", "right");
    expect(split?.allowed).toBe(true);
    const made = boxes(split?.result as MapLayout).find((box) => box.tiles.includes("c5"));
    expect(made?.tiles).toEqual(["c5"]);
    expect(boxes(split?.result as MapLayout).find((box) => box.id === "m-s2")?.tiles).toEqual(["p4", "k6"]);
    expect(find(places, "into", "m-s1")).toMatchObject({ allowed: false, reason: "Code 5 is in Session 2. This box holds Session 1." });
    expect(find(places, "split", "m-s1", "right")).toBeUndefined();
  });
});

describe("spotAt", () => {
  const map = inbox();
  const geometry = geometryOf(map, INBOX);
  const places = placesFor(map, INBOX, FACTS, { box: "m-s1" });
  const s2 = geometry.nodes["m-s2"];
  const s3 = geometry.nodes["m-s3"];

  it("near a box's edge is that edge; its middle is the swap; off the canvas is out", () => {
    expect(spotAt({ x: s2.x + 6, y: s2.y + s2.height / 2 }, places, geometry)).toBe(find(places, "insert", "m-s2", "left"));
    expect(spotAt({ x: s2.x + s2.width / 2, y: s2.y + s2.height / 2 }, places, geometry)).toBe(find(places, "swap", "m-s2"));
    expect(spotAt({ x: -5, y: 10 }, places, geometry)).toBe("out");
    expect(spotAt({ x: 10, y: geometry.height + 5 }, places, geometry)).toBe("out");
  });

  it("a refused edge under the pointer is returned as it is, so it can be dimmed and explained", () => {
    const spot = spotAt({ x: s3.x + s3.width / 2, y: s3.y + s3.height - 4 }, places, geometry);
    expect(spot).toMatchObject({ kind: "insert", target: "m-s3", side: "bottom", allowed: false });
  });

  it("inside the moving box itself, nothing", () => {
    const s1 = geometry.nodes["m-s1"];
    expect(spotAt({ x: s1.x + s1.width / 2, y: s1.y + s1.height / 2 }, places, geometry)).toBeNull();
  });

  it("between boxes, the nearest allowed edge within reach", () => {
    const point = { x: s2.x - 12, y: s2.y + 30 };
    const spot = spotAt(point, places, geometry) as Drop;
    expect(spot.allowed).toBe(true);
    expect(distanceToEdge(point, geometry.nodes[spot.target], spot.side as "left")).toBeLessThanOrEqual(24);
  });
});

describe("keyOrder", () => {
  it("box by box in reading order; top, left, the box, right, bottom", () => {
    const map = inbox();
    const order = keyOrder(placesFor(map, INBOX, FACTS, { box: "m-s2" }), map, geometryOf(map, INBOX));
    expect(order.slice(0, 5).map((drop) => `${drop.target}:${drop.kind}:${drop.side ?? ""}`)).toEqual(["m-s1:insert:top", "m-s1:insert:left", "m-s1:swap:", "m-s1:insert:right", "m-s1:insert:bottom"]);
    expect(order.at(-1)?.target).toBe("m-result");
  });
});

describe("sentences", () => {
  it("say where the thing went in plain words", () => {
    expect(dropSentence({ box: "m-s2" }, "Refund rules", { target: "m-s1", kind: "insert", side: "right", allowed: true }, "Classify")).toBe("Refund rules moved to the right of Classify.");
    expect(dropSentence({ box: "m-s1" }, "Classify", { target: "m-s2", kind: "swap", allowed: true }, "Refund rules")).toBe("Classify and Refund rules swapped.");
    expect(dropSentence({ tile: "f2" }, "File 2", { target: "m-s1", kind: "insert", side: "right", allowed: true }, "Classify")).toBe("File 2 moved to a new box to the right of Classify.");
    expect(dropSentence({ source: "c5" }, "Code 5", { target: "m-s2", kind: "split", side: "right", allowed: true }, "Refund rules")).toBe("Code 5 placed in a new box split from the right of Refund rules.");
    expect(MAP_MOVING_COPY.at(MAP_MOVING_COPY.place({ kind: "insert", side: "bottom" }, "Classify"))).toBe("Below Classify. Enter drops it here.");
    for (const sentence of Object.values(MAP_MOVING_COPY).filter((value): value is string => typeof value === "string")) expect(sentence).not.toMatch(/—/);
    expect(MAP_LAYOUT_COPY.lastTile).toBe("Remove the box instead.");
  });
});

/* ── 200 random allowed drops on the 50-tile build ── */

/** A small seeded generator: the same 200 drops every run. */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

describe("200 random allowed drops on fiftyTiles", () => {
  const fifty = mapSandboxFixture("fiftyTiles");
  const facts = orderFacts(fifty.steps, fifty.groups, fifty.files, fifty.results);
  const measure = measureFor("fiftyTiles");
  const every = [...fifty.steps.map((step) => step.id), ...fifty.results.map((result) => result.id)].sort();

  it("never break the order, and every tile stays placed exactly once", () => {
    const random = seeded(8);
    let map = fiftyLayout();
    let applied = 0;
    for (let round = 0; round < 400 && applied < 200; round += 1) {
      const all = boxes(map);
      const box = all[Math.floor(random() * all.length)];
      const moveTile = random() < 0.5 && box.tiles.length > 1;
      const moving = moveTile ? { tile: box.tiles[Math.floor(random() * box.tiles.length)] } : { box: box.id };
      const allowed = placesFor(map, measure, facts, moving).filter((drop) => drop.allowed);
      if (!allowed.length) continue;
      const drop = allowed[Math.floor(random() * allowed.length)];
      map = drop.result as MapLayout;
      applied += 1;
      expect(orderRefusal(map, geometryOf(map, measure), facts)).toBeNull();
      expect(mapLayoutRefusal(map)).toBeNull();
      expect([...placedTiles(map)].sort()).toEqual(every);
    }
    expect(applied).toBe(200);
  }, 60_000);

  it("lifts a box in under 50 ms (MS-03's number)", () => {
    const map = fiftyLayout();
    const geometry = geometryOf(map, measure);
    const id = "m-typed-f4";
    placesFor(map, measure, facts, { box: id });
    const runs = 5;
    const started = performance.now();
    for (let run = 0; run < runs; run += 1) keyOrder(placesFor(map, measure, facts, { box: id }), map, geometry);
    const each = (performance.now() - started) / runs;
    // eslint-disable-next-line no-console -- the prompt asks for the number in the report
    console.info(`MS-08 drag start, 50 tiles, one box: ${each.toFixed(2)} ms`);
    expect(each).toBeLessThan(50);
  });
});
