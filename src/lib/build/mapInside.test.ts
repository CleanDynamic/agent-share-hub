// MS-10 — inside a box: layout, reorder, indent, Show, notes, titles and text boxes, as pure sums.

import { describe, expect, it } from "vitest";

import { step } from "@/dev/fixtures/sandbox";
import { mapSandboxFixture } from "@/dev/fixtures/mapSandbox";

import type { Step } from "./graph";
import { geometryOf } from "./mapGeometry";
import {
  MAP_INSIDE_COPY,
  acrossNeeds,
  clampIndent,
  indentTile,
  nextSlot,
  reorderTile,
  roomierSide,
  setBoxLayout,
  setNote,
  setNotesSide,
  settingsRowsOf,
  shownParts,
  slotIndexAt,
  tilePartsOf,
  toggleShow,
} from "./mapInside";
import { addTextBox, boxes, boxOfTile, insertNode, MAP_LAYOUT_COPY, MAP_LIMITS, mapLayoutOf, mapLayoutRefusal, moveTile, nodeById, setExplanation, setTitle, type MapBox, type MapLayout, type TreeResult } from "./mapLayout";
import { orderFacts, orderRefusal, tileOptionsOf } from "./mapOrder";
import { box, INBOX, inboxBare, layout, region, split } from "./mapSandboxTestSupport";

const inbox = mapSandboxFixture("supportInbox");
const FACTS = orderFacts(inbox.steps, inbox.groups, inbox.files, inbox.results);
/** The result was allowed: anything else fails the test with its reason. */
function must(result: TreeResult): asserts result is Extract<TreeResult, { ok: true }> {
  if ("reason" in result) throw new Error(result.reason);
}
const boxIn = (map: MapLayout, id: string) => nodeById(map, id) as MapBox;
/** Ids for new nodes: the first is `first`, then `first-2`, `first-3`. */
const ids = (first: string) => {
  let made = 0;
  return () => (made++ === 0 ? first : `${first}-${made}`);
};
const name = (tile: string) => `Tile ${tile.replace(/\D/g, "")}`;

/** Four loose tiles, in no session: u4 uses u1, so u4 can never come before u1; the rest ran together. */
const loose = (id: string, number: string, over: Partial<Step> = {}): Step => step({ id, number, kind: "prompt", title: `Loose ${number}`, defaultTitle: `Prompt ${number}`, text: "Words.", session: null, ...over });
const LOOSE = [loose("u1", "1"), loose("u2", "2"), loose("u3", "3"), loose("u4", "4", { uses: [{ kind: "output", node_id: "u1" }] })];
const LOOSE_FACTS = orderFacts(LOOSE, []);
const looseMap = () => layout(box("m-u", ["u1", "u2", "u3", "u4"]));
const looseMeasure = { tile: () => ({ height: 100, minWidth: 200 }), chrome: () => ({ head: 40, noteWidth: 200 }) };

describe("layout", () => {
  it("switches keep the tiles in their order, and Grid with 3 columns fills row by row", () => {
    const map = inboxBare();
    for (const [kind, columns] of [["across", 2], ["grid", 2], ["grid", 3], ["stack", 2]] as const) {
      const result = setBoxLayout(map, "m-s1", kind, columns);
      expect(result.ok).toBe(true);
      must(result);
      const changed = boxIn(result.layout, "m-s1");
      expect(changed.tiles).toEqual(["p1", "f2", "p3"]);
      expect(changed.layout).toBe(kind);
      expect(changed.gridColumns).toBe(kind === "grid" ? columns : undefined);
      expect(orderRefusal(result.layout, geometryOf(result.layout, INBOX), FACTS)).toBeNull();
    }
    const grid = setBoxLayout(map, "m-s1", "grid", 3);
    must(grid);
    const geometry = geometryOf(grid.layout, INBOX);
    const [a, b, c] = ["p1", "f2", "p3"].map((tile) => geometry.tiles[tile]);
    expect(a.y).toBe(b.y);
    expect(b.y).toBe(c.y);
    expect(a.x).toBeLessThan(b.x);
    expect(b.x).toBeLessThan(c.x);
    const two = setBoxLayout(map, "m-s1", "grid", 2);
    must(two);
    const laid = geometryOf(two.layout, INBOX);
    expect(laid.tiles.p3.y).toBeGreaterThan(laid.tiles.p1.y);
    expect(laid.tiles.p3.x).toBe(laid.tiles.p1.x);
  });

  it("says how wide Across needs the box, and the box grows or shrinks with its layout", () => {
    const map = inboxBare({ width: 720 });
    const geometry = geometryOf(map, INBOX);
    const s1 = boxIn(map, "m-s1");
    const needs = acrossNeeds(s1, geometry.nodes["m-s1"].width, INBOX);
    expect(needs).toBeGreaterThan(geometry.nodes["m-s1"].width);
    expect(acrossNeeds(s1, needs as number, INBOX)).toBeNull();
    const stacked = geometry.nodes["m-s3"].height;
    const result = setBoxLayout(map, "m-s3", "stack");
    must(result);
    expect(geometryOf(result.layout, INBOX).nodes["m-s3"].height).toBeGreaterThan(stacked);
  });

  it("sets and clears the notes side", () => {
    const left = setNotesSide(inboxBare(), "m-s1", "left");
    must(left);
    expect(boxIn(left.layout, "m-s1").notesSide).toBe("left");
    const off = setNotesSide(left.layout, "m-s1", null);
    must(off);
    expect("notesSide" in boxIn(off.layout, "m-s1")).toBe(false);
    expect(setNotesSide(inboxBare(), "m-root", "left")).toEqual({ ok: false, reason: MAP_LAYOUT_COPY.notABox });
  });
});

describe("reorder", () => {
  it("only offers places the order allows", () => {
    const map = looseMap();
    const up = reorderTile(map, "u3", 0, LOOSE_FACTS);
    must(up);
    expect(boxIn(up.layout, "m-u").tiles).toEqual(["u3", "u1", "u2", "u4"]);
    const refused = reorderTile(map, "u4", 0, LOOSE_FACTS);
    expect(refused.ok).toBe(false);
    // Inside one session, every tile follows the one before it.
    expect(reorderTile(inboxBare(), "f2", 0, FACTS)).toEqual({ ok: false, reason: expect.stringContaining("File 2") });
  });

  it("moves to the next allowed place by key, skipping refused ones, and says why it can't", () => {
    const map = layout(box("m-u", ["u2", "u1", "u3", "u4"]));
    const at = boxIn(map, "m-u");
    // u4 up: u3 is free to pass, u1 isn't.
    expect(nextSlot(at, "u4", -1, LOOSE_FACTS, name)).toEqual({ index: 2 });
    const afterOne = reorderTile(map, "u4", 2, LOOSE_FACTS);
    must(afterOne);
    expect(nextSlot(boxIn(afterOne.layout, "m-u"), "u4", -1, LOOSE_FACTS, name)).toEqual({ reason: "Tile 4 comes after tile 1, so it can't move up." });
    expect(nextSlot(at, "u2", -1, LOOSE_FACTS, name)).toEqual({ reason: MAP_INSIDE_COPY.first("Tile 2") });
    expect(nextSlot(boxIn(inboxBare(), "m-s2"), "k6", -1, FACTS, name)).toEqual({ reason: "Tile 6 comes after tile 5, so it can't move up." });
    expect(nextSlot(boxIn(inboxBare(), "m-s2"), "c5", 1, FACTS, name)).toEqual({ reason: "Tile 5 comes before tile 6, so it can't move down." });
  });

  it("stores build order when the tiles are back in it", () => {
    const map = looseMap();
    const there = reorderTile(map, "u2", 0, LOOSE_FACTS);
    must(there);
    const back = reorderTile(there.layout, "u2", 1, LOOSE_FACTS);
    must(back);
    expect(boxIn(back.layout, "m-u").tiles).toEqual(["u1", "u2", "u3", "u4"]);
  });

  it("finds the place under the pointer in a Stack, Across and a Grid", () => {
    const map = looseMap();
    const geometry = geometryOf(map, looseMeasure);
    const slot = (tile: string) => geometry.tiles[tile];
    expect(slotIndexAt(map, geometry, "u4", { x: slot("u1").x + 10, y: slot("u1").y + 10 })).toBe(0);
    expect(slotIndexAt(map, geometry, "u4", { x: slot("u2").x + 10, y: slot("u2").y + 90 })).toBe(2);
    expect(slotIndexAt(map, geometry, "u1", { x: -5, y: 0 })).toBeNull();
    const across = layout(box("m-u", ["u1", "u2", "u3", "u4"], { layout: "across" }), { width: 1200 });
    const wide = geometryOf(across, looseMeasure);
    expect(slotIndexAt(across, wide, "u1", { x: wide.tiles.u3.x + wide.tiles.u3.width - 5, y: wide.tiles.u3.y + 5 })).toBe(2);
    const grid = layout(box("m-u", ["u1", "u2", "u3", "u4"], { layout: "grid", gridColumns: 2 }));
    const g = geometryOf(grid, looseMeasure);
    expect(slotIndexAt(grid, g, "u1", { x: g.tiles.u4.x + g.tiles.u4.width - 5, y: g.tiles.u4.y + 5 })).toBe(3);
  });
});

describe("indent", () => {
  it("indents one level under the tile above, three at most, and never the first tile", () => {
    let map = inboxBare();
    expect(indentTile(map, "p1", 1)).toEqual({ ok: false, reason: MAP_INSIDE_COPY.firstTile });
    const one = indentTile(map, "f2", 1);
    must(one);
    map = one.layout;
    expect(boxIn(map, "m-s1").indent).toEqual({ f2: 1 });
    expect(indentTile(map, "f2", 1)).toEqual({ ok: false, reason: MAP_INSIDE_COPY.underAbove });
    const two = indentTile(map, "p3", 1);
    must(two);
    const three = indentTile(two.layout, "p3", 1);
    must(three);
    expect(boxIn(three.layout, "m-s1").indent).toEqual({ f2: 1, p3: 2 });
    // Order never changes.
    expect(boxIn(three.layout, "m-s1").tiles).toEqual(["p1", "f2", "p3"]);
    const deep = layout(box("m-d", ["a", "b", "c", "d", "e"], { indent: { b: 1, c: 2, d: 3 } }));
    expect(indentTile(deep, "d", 1)).toEqual({ ok: false, reason: MAP_INSIDE_COPY.deepest });
    expect(indentTile(deep, "e", 1).ok).toBe(true);
    expect(indentTile(layout(box("m-a", ["a", "b"], { layout: "across" })), "b", 1)).toEqual({ ok: false, reason: MAP_INSIDE_COPY.stackOnly });
  });

  it("brings a tile back with Shift Tab, taking the tiles under it along", () => {
    const deep = layout(box("m-d", ["a", "b", "c", "d"], { indent: { b: 1, c: 2, d: 3 } }));
    const out = indentTile(deep, "b", -1);
    must(out);
    expect(boxIn(out.layout, "m-d").indent).toEqual({ c: 1, d: 2 });
    expect(indentTile(deep, "a", -1)).toEqual({ ok: false, reason: MAP_INSIDE_COPY.notIndented });
    expect(clampIndent(["x", "y"], { x: 2, y: 3 })).toEqual({ y: 1 });
  });
});

describe("Show", () => {
  const prompt = step({ id: "s1", number: "1", kind: "prompt", text: "Turn the refund policy into rules.", settings: { model: "Opus 5.5", effort: "high", instructions: "" } });
  const bare = step({ id: "s2", number: "2", kind: "prompt", text: "Words." });
  const code = step({ id: "s3", number: "3", kind: "code", text: "const a = 1;", language: "ts", filename: "a.ts" });
  const withFiles = step({
    id: "s4",
    number: "4",
    kind: "prompt",
    text: "Look.",
    attachments: [
      { id: "f", name: "notes.pdf", mediaId: "m1", size: 10, mime: "application/pdf", kind: "pdf" },
      { id: "g", name: "shot.png", mediaId: "m2", size: 10, mime: "image/png", kind: "picture" },
    ],
  });

  it("offers only the parts a tile has", () => {
    expect(tilePartsOf(prompt)).toEqual(["text", "settings"]);
    expect(tilePartsOf(bare)).toEqual(["text"]);
    expect(tilePartsOf(code)).toEqual(["settings", "code"]);
    expect(tilePartsOf(withFiles)).toEqual(["text", "files", "picture"]);
    expect(tilePartsOf(undefined)).toEqual([]);
    expect(settingsRowsOf(prompt)).toEqual([
      { label: "Model", value: "Opus 5.5" },
      { label: "Reasoning effort", value: "High" },
    ]);
  });

  it("stores only changes from the default, and refuses a part the tile doesn't have", () => {
    const map = layout(box("m-a", ["s1", "s3"]));
    const on = toggleShow(map, prompt, "settings", true);
    must(on);
    expect(boxIn(on.layout, "m-a").show).toEqual({ s1: ["text", "settings"] });
    expect(shownParts(prompt, boxIn(on.layout, "m-a").show.s1)).toEqual(["text", "settings"]);
    const off = toggleShow(on.layout, prompt, "settings", false);
    must(off);
    expect(boxIn(off.layout, "m-a").show).toEqual({});
    expect(toggleShow(map, prompt, "picture", true)).toEqual({ ok: false, reason: MAP_INSIDE_COPY.noPart("Picture") });
    // A code tile's default shows its code.
    expect(shownParts(code, undefined)).toEqual(["code"]);
    const codeOff = toggleShow(map, code, "code", false);
    must(codeOff);
    expect(boxIn(codeOff.layout, "m-a").show).toEqual({ s3: [] });
  });

  it("grows the tile and its box", () => {
    const map = inboxBare();
    const p4 = inbox.steps.find((each) => each.id === "p4") as Step;
    const withSettings = { ...p4, settings: { model: "Opus 5.5", effort: "high" as const, instructions: "" } };
    const on = toggleShow(map, withSettings, "settings", true);
    must(on);
    const before = geometryOf(map, INBOX);
    const after = geometryOf(on.layout, INBOX);
    expect(after.tiles.p4.height).toBeGreaterThan(before.tiles.p4.height);
    expect(after.nodes["m-s2"].height).toBeGreaterThan(before.nodes["m-s2"].height);
  });
});

describe("notes and titles", () => {
  it("saves a note within its limit, sets the notes side, and moves the note with its tile", () => {
    const map = inboxBare();
    const noted = setNote(map, "p1", "Starts the build", "left");
    must(noted);
    expect(boxIn(noted.layout, "m-s1").notes).toEqual({ p1: "Starts the build" });
    expect(boxIn(noted.layout, "m-s1").notesSide).toBe("left");
    expect(geometryOf(noted.layout, INBOX).notes.p1).toBeDefined();
    expect(setNote(map, "p1", "x".repeat(MAP_LIMITS.note + 1))).toEqual({ ok: false, reason: MAP_LAYOUT_COPY.note });
    const cleared = setNote(noted.layout, "p1", "");
    must(cleared);
    expect(boxIn(cleared.layout, "m-s1").notes).toEqual({});

    // Into another box of its session, whose notes column was off: the note comes too, and is drawn.
    const two = layout(split("m-root", "down", [box("m-x", ["p1", "f2"], { notes: { f2: "Labels" }, notesSide: "left" }), box("m-y", ["p3"])]));
    const moved = moveTile(two, "f2", "m-y", tileOptionsOf(FACTS));
    must(moved);
    expect(boxIn(moved.layout, "m-y").notes).toEqual({ f2: "Labels" });
    expect(boxIn(moved.layout, "m-y").notesSide).toBe("right");
  });

  it("picks the side with more room", () => {
    const geometry = geometryOf(inboxBare(), INBOX);
    expect(roomierSide(geometry, "m-s1")).toBe("right");
    expect(roomierSide(geometry, "m-s2")).toBe("left");
  });

  it("saves titles and explanations within their limits; empty takes them away", () => {
    const map = inboxBare();
    const titled = setTitle(map, "m-s1", "Classify the inbox");
    must(titled);
    expect(boxIn(titled.layout, "m-s1").title).toBe("Classify the inbox");
    expect(setTitle(map, "m-s1", "x".repeat(MAP_LIMITS.title + 1))).toEqual({ ok: false, reason: MAP_LAYOUT_COPY.title });
    const untitled = setTitle(titled.layout, "m-s1", "");
    must(untitled);
    expect("title" in boxIn(untitled.layout, "m-s1")).toBe(false);
    expect(setExplanation(map, "m-s1", "x".repeat(MAP_LIMITS.explanation + 1))).toEqual({ ok: false, reason: MAP_LAYOUT_COPY.explanation });
  });
});

describe("text boxes", () => {
  it("adds one at the top of the canvas or above a box, ignored by the order check, and moves like any box", () => {
    const map = inboxBare();
    const top = addTextBox(map, null, { newId: ids("m-text") });
    must(top);
    expect(boxes(top.layout)[0]).toMatchObject({ id: "m-text", tiles: [] });
    expect(mapLayoutRefusal(top.layout)).toBeNull();
    expect(orderRefusal(top.layout, geometryOf(top.layout, INBOX), FACTS)).toBeNull();

    const above = addTextBox(map, "m-s2", { newId: ids("m-intro") });
    must(above);
    const geometry = geometryOf(above.layout, INBOX);
    expect(geometry.nodes["m-intro"].y).toBeLessThan(geometry.nodes["m-s2"].y);
    expect(geometry.nodes["m-intro"].x).toBe(geometry.nodes["m-s2"].x);

    const titled = setTitle(above.layout, "m-intro", "How the inbox gets triaged");
    must(titled);
    const moved = insertNode(titled.layout, "m-intro", "m-result", "bottom");
    must(moved);
    expect(boxes(moved.layout).at(-1)).toMatchObject({ id: "m-intro", title: "How the inbox gets triaged" });
    expect(orderRefusal(moved.layout, geometryOf(moved.layout, INBOX), FACTS)).toBeNull();
    // Read back as stored.
    expect(mapLayoutOf({ map_layout: moved.layout })?.root).toEqual(moved.layout.root);
  });

  it("goes above a session's frame round its lone box, never inside it", () => {
    const map = layout(split("m-root", "down", [region("m-r", { session: "typed-s1" }, box("m-s1", ["p1", "f2", "p3"])), box("m-s2", ["p4", "c5", "k6"])]));
    const added = addTextBox(map, "m-s1", { newId: ids("m-t") });
    must(added);
    expect((nodeById(added.layout, "m-r") as { child: { id: string } }).child.id).toBe("m-s1");
    expect(boxOfTile(added.layout, "p1")?.id).toBe("m-s1");
  });
});
