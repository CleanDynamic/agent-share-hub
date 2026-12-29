/* RE-13: what is made from the page itself, held to the database's own copy (start_making). */
import { describe, expect, it } from "vitest";

import type { NodeTree } from "@/lib/build/types";
import { asksOf, leansOn, nextUndone, pageMaking, stepsHolding } from "./pageSteps";
import { pasteText } from "../../../supabase/functions/_shared/making/text.ts";

const node = (id: string, position: number, type: string, title: string | null, payload: Record<string, unknown>, children: NodeTree[] = []): NodeTree =>
  ({ id, build_id: "b", parent_id: null, position, type, title, note: null, payload, source_ref: null, children }) as unknown as NodeTree;
const inside = (parent: string, one: NodeTree): NodeTree => ({ ...one, parent_id: parent });

const tree = [
  node("rules", 1, "prompt", "Gather the rules", { session: "s1", text: "Find the rules for {client}." }),
  node("table", 2, "document", "Rules table", { session: "s1", made_by: "rules", text: "band,rate" }),
  node("engine", 3, "prompt", "Write the engine", { session: "s2", text: "Use the table for {client} in {year}.", uses: [{ kind: "file", node_id: "table" }], variables: [{ name: "year", description: "The tax year" }] }, [inside("engine", node("snippet", 1, "code", "Start here", { source: "import { client } from './rules';\nconst a = 1;" }))]),
  node("rows", 4, "dataset", "Estates", { step: true, session: "s2", sample: [{ name: "x" }], sample_public: false }),
  node("check", 5, "eval_run", null, { session: "s2", tested: "The engine runs", uses: [{ kind: "output", node_id: "gone" }] }),
];
const making = { sessions_meta: { s1: { tool: "claude", date: "2026-12-01", title: "Rules", workstream: "p1" }, s2: { tool: "claude", date: "2026-12-02", workstream: "p2" } }, workstreams: [{ key: "p1", name: "Rules and data" }, { key: "p2", name: "Engine" }] };

describe("what is being made", () => {
  it("numbers a build's steps as its page does, and keeps those numbers in a piece", () => {
    expect(pageMaking(tree, making)?.steps.map((step) => [step.at, step.number, step.stepId])).toEqual([[1, 1, "rules"], [2, 2, "engine"], [3, 3, "rows"], [4, 4, "check"]]);
    expect(pageMaking(tree, making, "session", "s2")?.steps.map((step) => [step.at, step.number])).toEqual([[1, 2], [2, 3], [3, 4]]);
    expect(pageMaking(tree, making, "part", "p2")).toMatchObject({ name: "Engine", steps: [{ stepId: "engine" }, { stepId: "rows" }, { stepId: "check" }] });
  });
  it("makes a piece inside a step with that step, and nothing that isn't there", () => {
    expect(pageMaking(tree, making, "step", "snippet")).toMatchObject({ key: "engine", name: "Write the engine" });
    expect(stepsHolding(tree).get("table")).toBe("rules");
    for (const [what, key] of [["step", "no"], ["session", "no"], ["part", "no"]] as const) expect(pageMaking(tree, making, what, key)).toBeNull();
  });
  it("names what an earlier step made, and brings it along when that step isn't being made", () => {
    const whole = pageMaking(tree, making);
    expect(whole?.steps[1].step.pieces).toEqual([expect.objectContaining({ id: "snippet", is: "inside" }), { id: "table", type: "document", title: "Rules table", is: "used", from: 1 }]);
    const alone = pageMaking(tree, making, "step", "engine");
    expect(alone?.steps[0].step.pieces[1]).toMatchObject({ id: "table", from: 1, payload: { text: "band,rate" } });
    expect(leansOn(alone as NonNullable<typeof alone>, (name, step) => `${name}, from step ${step}`)).toBe("Rules table, from step 1");
    expect(leansOn(whole as NonNullable<typeof whole>, (name) => name)).toBeNull();
  });
  it("never carries rows the builder kept back", () => {
    expect(JSON.stringify(pageMaking(tree, making)?.steps[2])).not.toContain('"sample"');
  });
  it("asks for each variable once, says what it is for and how many steps use it", () => {
    expect(asksOf(pageMaking(tree, making)?.steps ?? [])).toEqual([{ name: "client", description: "", steps: 2 }, { name: "year", description: "The tax year", steps: 1 }]);
  });
  it("pastes a prompt as written, with what goes with it and never what came back", () => {
    const [first, engine] = pageMaking(tree, making)?.steps ?? [];
    expect(pasteText(first.step, { client: "C-0147" })).toBe("Find the rules for C-0147.");
    const text = pasteText(engine.step, { client: "C-0147" });
    expect(text.startsWith("Use the table for C-0147 in {year}.\n\nStart here (Code):")).toBe(true);
    expect(text, "braces in code are code").toContain("import { client } from './rules';\nconst a = 1;");
    expect(text).toContain("Rules table (File): use the one from step 1.");
  });
  it("goes to the next step not done, then back to one left behind", () => {
    const steps = [{ at: 1, done: false }, { at: 2, done: true }, { at: 3, done: false }];
    expect([nextUndone(steps, 1), nextUndone(steps, 3), nextUndone(steps.map((step) => ({ ...step, done: true })), 1)]).toEqual([3, 1, null]);
  });
});
