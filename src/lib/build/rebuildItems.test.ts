// VW-06: what the rebuild viewer walks: `changeSet`'s steps, first to last, with a moved step as a line and no item.
import { describe, expect, it } from "vitest";

import { build, nodeTypes } from "../../../e2e/build-page/build";
import { CHANGED, rebuild, rebuildNodes, rebuiltId, viewerNodes } from "../../../e2e/viewers/fixture-viewers";
import { nestNodes } from "./nodes";
import { changeSet, serialiseChangeSet } from "./rebuild";
import { rebuildReadingOf } from "./rebuildItems";
import type { BuildRecord } from "./types";

type Row = Record<string, unknown> & { id: string; payload: Record<string, unknown> };
const record = (header: unknown, nodes: readonly unknown[]): BuildRecord => ({ build: header, tree: nestNodes(nodes as never), tray: [], events: [], nodeTypes }) as never;
const posted = record(build, viewerNodes);
const theirs = record(rebuild, rebuildNodes);

const node = (id: string, position: number, text: string, more: Record<string, unknown> = {}) => ({ id, build_id: "b", parent_id: null, position, type: "prompt", title: `Step ${id}`, note: null, payload: { text }, source_ref: null, is_gap: false, ...more }) as unknown as Row;
const small = (nodes: Row[], making: unknown = null) => record({ id: "b", title: "A build", outcome: null, making }, nodes);
const said = (words: readonly { text: string; mark: string }[], mark: string) => words.filter((word) => word.mark === mark).map((word) => word.text).join("");

describe("the example rebuild", () => {
  const reading = rebuildReadingOf(posted, theirs);
  it("has one item for each step changeSet says changed, in step order", () => {
    expect(reading.items.map((item) => item.id)).toEqual(CHANGED.map((change) => change.node));
    expect(changeSet(posted, theirs).changed.map((change) => change.node_id)).toEqual(CHANGED.map((change) => rebuiltId(change.node)));
  });
  it("says each in serialiseChangeSet's words, with the step's number", () => {
    expect(reading.lines.map((line) => line.words)).toEqual(serialiseChangeSet(changeSet(posted, theirs)).filter((line) => line.kind === "changed").map((line) => line.text));
    expect(reading.lines.every((line) => line.number !== null && line.at !== null)).toBe(true);
    expect(reading.steps.changed).toBe(3);
    expect(reading.steps.of).toBeGreaterThan(3);
  });
  it("marks each version against the other", () => {
    const { original, rebuild: now } = reading.items[0];
    expect(said(now!.words, "added")).toContain("as Excel");
    expect(said(now!.words, "removed")).toBe("");
    expect(said(original!.words, "added")).toBe("");
    expect(said(original!.words, "removed")).not.toBe("");
  });
});

describe("what is an item", () => {
  it("a step added or taken out is one, in its place; the other build does not have it", () => {
    const source = small([node("a", 0, "First"), node("b", 1, "Second"), node("c", 2, "Third")]);
    const made = small([node("a2", 0, "First", { title: "Step a" }), node("c2", 1, "Third, better", { title: "Step c" }), node("d2", 2, "Fourth", { type: "decision" })]);
    const { items, steps } = rebuildReadingOf(source, made);
    expect(items.map((item) => [item.id, item.original === null, item.rebuild === null])).toEqual([["b", false, true], ["c", false, false], ["d2", true, false]]);
    expect(steps).toEqual({ changed: 3, of: 4 });
  });
  it("a session's own change is a line and no item, and a rebuild that changed no step has none", () => {
    const with_ = (model: string) => ({ sessions_meta: { s: { model } }, session_order: ["s"] });
    const reading = rebuildReadingOf(small([node("a", 0, "One")], with_("claude-opus-4-1")), small([node("a2", 0, "One", { title: "Step a" })], with_("claude-sonnet-4-5")));
    expect(reading.items).toEqual([]);
    expect(reading.lines.map((line) => [line.at, line.words.startsWith("Changed Session 1's model")])).toEqual([[null, true]]);
  });
  it("a pair made by place alone is not sure", () => {
    const { items } = rebuildReadingOf(small([node("a", 0, "One thing")]), small([node("z", 0, "Another", { title: "Renamed" })]));
    expect(items.map((item) => item.sure)).toEqual([false]);
  });
});

describe("what is not shown", () => {
  it("code that is not shared, on either side, gives no lines", () => {
    const code = (id: string, payload: Record<string, unknown>) => node(id, 0, "", { type: "code", title: "a.ts", payload });
    const { items } = rebuildReadingOf(small([code("a", { source: "secret()", shared: "none" })]), small([code("b", { source: "open()" })]));
    expect(items[0].notShared).toBe(true);
    expect(JSON.stringify(items[0])).not.toMatch(/secret|open\(/);
  });
  it("a change that is not words is named, never drawn as it is stored", () => {
    const { items } = rebuildReadingOf(small([node("a", 0, "One", { payload: { text: "One", needs_ids: ["x"] } })]), small([node("b", 0, "One", { title: "Step a", payload: { text: "One", needs_ids: ["y"] } })]));
    expect(items[0].also).toEqual(["Needs ids"]);
    expect([...items[0].original!.facts, ...items[0].rebuild!.facts]).toEqual([]);
  });
});
