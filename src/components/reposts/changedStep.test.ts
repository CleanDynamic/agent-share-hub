// RP-09 Part 1: what counts as a change to a step that was passed on.
import { describe, expect, it } from "vitest";

import { ATTACHMENTS, CALCULATOR_ID, NODES, POST, STEP, calculator } from "@/dev/fixtures/reposts";
import type { BuildReading } from "@/components/build/useBuildReader";
import { nestNodes } from "@/lib/build/nodes";
import type { NodeTree } from "@/lib/build/types";

import { stepCopy } from "../../../supabase/functions/_shared/steps/copy";
import { copyNow, hasStep, stepChanged } from "./changedStep";

type Node = (typeof NODES)[number];
const rows = NODES.filter((row) => row.build_id === CALCULATOR_ID);
const reading = (nodes: readonly Node[]): BuildReading => ({
  state: "found", published: true, view: null, tree: nestNodes(nodes as never) as NodeTree[],
  build: { id: CALCULATOR_ID, slug: calculator.slug, title: calculator.title, builderId: calculator.creator_id },
});
/** Every step of the build with its rows changed as asked. */
const edited = (change: (row: Node) => Partial<Node>) => reading(rows.map((row) => ({ ...row, ...change(row) })));
const databaseCopy = (id: string) => stepCopy({ stamp: "", build: { id: CALCULATOR_ID, title: calculator.title, slug: calculator.slug, creator_id: calculator.creator_id }, nodes: rows as never }, id);
const four = ATTACHMENTS.find((row) => row.post_id === POST.priyaOnStep)!.snapshot;
const id = STEP[9];

describe("a step that was passed on", () => {
  it("is the same while nobody edits it, whichever step it is", () => {
    for (const row of rows) expect(stepChanged(databaseCopy(row.id), reading(rows), row.id), row.title ?? row.id).toBe(false);
    expect(stepChanged(four, reading(rows), id)).toBe(false);
  });

  it("has changed when its words, its title or its model did", () => {
    for (const change of [{ text: "Write the engine, and nothing else." }, { model: "claude-haiku-5-5" }]) expect(stepChanged(four, edited((row) => (row.id === id ? { payload: { ...row.payload, ...change } } : {})), id), JSON.stringify(change)).toBe(true);
    expect(stepChanged(four, edited((row) => (row.id === id ? { title: "Write the engine again" } : {})), id)).toBe(true);
  });

  it("has changed when a piece was sent with it, edited or taken out", () => {
    const sent = { ...rows[0], id: "sent-1", parent_id: id, position: 0, type: "document", title: "Rates.pdf", payload: { text: "The rates" } } as Node;
    const withIt = [...rows, sent];
    expect(stepChanged(four, reading(withIt), id)).toBe(true);
    const copy = copyNow(reading(withIt), id);
    expect(stepChanged(copy, reading(withIt), id)).toBe(false);
    expect(stepChanged(copy, reading([...rows, { ...sent, title: "Rates 2026.pdf" }]), id)).toBe(true);
    expect(stepChanged(copy, reading(rows), id)).toBe(true);
  });

  it("is the same with a new place, a new number or another build title", () => {
    const moved = edited((row) => (row.parent_id === null ? { position: 1000 - row.position } : {}));
    expect(stepChanged(four, moved, id)).toBe(false);
    expect(stepChanged(four, { ...moved, build: { ...moved.build!, title: "Another title" } }, id)).toBe(false);
  });

  it("is never called changed where it can't be compared", () => {
    expect(stepChanged(null, reading(rows), id)).toBe(false);
    expect(stepChanged(four, reading(rows.filter((row) => row.id !== id)), id)).toBe(false);
  });
});

describe("whether the build has it", () => {
  it("is known once the build is read, and for a build that is a draft again", () => {
    expect(hasStep(reading(rows), id)).toBe(true);
    expect(hasStep(reading(rows.filter((row) => row.id !== id)), id)).toBe(false);
    expect(hasStep({ state: "missing", published: false, build: null }, id)).toBe(false);
    for (const state of ["loading", "failed"] as const) expect(hasStep({ state, published: false, build: null }, id)).toBeNull();
  });
});
