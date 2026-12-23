// TR-02 Part 1: which step brought back each output, from `made_by`, from the nesting, or from an old build's own records.

import { describe, expect, it } from "vitest";

import { buildSteps, makersOf } from "./graph";
import { tileLinksOf } from "./sessionMap";
import { nestNodes } from "./nodes";
import { goingWith } from "./removeNodes";
import type { BuildNode, NodeTree } from "./types";

const row = (id: string, type: string, position: number, payload: Record<string, unknown> = {}, more: Record<string, unknown> = {}): BuildNode =>
  ({ id, build_id: "b", parent_id: null, position, type, title: null, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", ...more }) as unknown as BuildNode;
const makers = (rows: BuildNode[]) => Object.fromEntries(makersOf(nestNodes(rows)));
const steps = (rows: BuildNode[]) => buildSteps(nestNodes(rows)).map((step) => step.id);

const ask = (id: string, position: number, text: string, session = "s1") => row(id, "prompt", position, { text, session });
const turn = (index: number, session_id = "chat") => ({ source_ref: { session_id, index } });

describe("makersOf (TR-02)", () => {
  it("reads made_by on a file, code, a command and a text, and leaves other kinds alone", () => {
    const rows = [ask("p", 1, "go"), ...["document", "code", "command", "text", "decision"].map((type, i) => row(type, type, i + 2, { made_by: "p" }))];
    expect(makers(rows)).toEqual({ document: "p", code: "p", command: "p", text: "p" });
    expect(steps(rows)).toEqual(["p"]);
  });

  it("reads a command or a text nested in a step as that step's", () => {
    const rows = [ask("p", 1, "go"), row("c", "command", 1, { command: "ls" }, { parent_id: "p" }), row("d", "dataset", 2, {}, { parent_id: "p" })];
    expect(makers(rows)).toEqual({ c: "p" });
  });

  it("reads old code after a prompt as its output when the transcript turn says so", () => {
    const rows = [row("p", "prompt", 1, { text: "go", session: "s1" }, turn(4)), row("c1", "code", 2, { source: "x", session: "s1" }, turn(5)), row("c2", "code", 3, { source: "y", session: "s1" }, turn(5))];
    expect(makers(rows)).toEqual({ c1: "p", c2: "p" });
    expect(steps(rows)).toEqual(["p"]);
  });

  it("reads old code whose What did you ask? is the prompt's own words", () => {
    const rows = [ask("p", 1, "Write the\n schema"), row("c", "code", 2, { source: "x", ask: "Write the schema", session: "s1" })];
    expect(makers(rows)).toEqual({ c: "p" });
  });

  it("leaves old code a step when nothing says which prompt wrote it", () => {
    for (const code of [
      row("c", "code", 2, { source: "x", session: "s1" }),
      row("c", "code", 2, { source: "x", ask: "Something else", session: "s1" }),
      row("c", "code", 2, { source: "x", session: "s1" }, turn(9)),
      row("c", "code", 2, { source: "x", session: "s1" }, turn(5, "another chat")),
    ]) {
      const rows = [row("p", "prompt", 1, { text: "go", session: "s1" }, turn(4)), code];
      expect(makers(rows)).toEqual({});
      expect(steps(rows)).toEqual(["p", "c"]);
    }
  });

  it("never guesses across a step or a session", () => {
    const code = row("c", "code", 3, { source: "x", ask: "go", session: "s1" });
    expect(makers([ask("p", 1, "go"), row("m", "manual_step", 2, { session: "s1" }), code])).toEqual({});
    expect(makers([ask("p", 1, "go"), ask("q", 2, "next"), code])).toEqual({});
    expect(makers([ask("p", 1, "go", "s2"), code])).toEqual({});
    // Code no prompt is said to have written is a step of its own, so what follows it is not the prompt's either.
    expect(makers([ask("p", 1, "go"), row("own", "code", 2, { source: "y", session: "s1" }), code])).toEqual({});
  });

  it("keeps a made File tile where it was when its maker is not a step of the build", () => {
    expect(steps([ask("p", 1, "go"), row("f", "document", 2, { step: true, title: "a.md", made_by: "gone" })])).toEqual(["p", "f"]);
    expect(steps([ask("p", 1, "go"), row("f", "document", 2, { step: true, title: "a.md", made_by: "p" })])).toEqual(["p"]);
  });

  it("takes what a step brought back with the step when it is removed", () => {
    const rows = [ask("p", 1, "go"), row("c", "command", 2, { made_by: "p" }), row("t", "text", 3, { made_by: "p" }), ask("q", 4, "next")];
    expect(goingWith(nestNodes(rows), ["p"]).sort()).toEqual(["c", "p", "t"]);
  });
});

describe("a link to a made file (TR-02)", () => {
  it("stored as an output reads as that file, so the Map still joins the step that made it to the step that uses it", () => {
    const tree = [
      { id: "p1", build_id: "b", parent_id: null, type: "prompt", title: null, position: 1, payload: { text: "Write the notes" }, children: [] },
      { id: "f1", build_id: "b", parent_id: null, type: "document", title: null, position: 2, payload: { title: "notes.md", step: true, made_by: "p1" }, children: [] },
      { id: "p2", build_id: "b", parent_id: null, type: "prompt", title: null, position: 3, payload: { text: "Use them", uses: [{ kind: "output", node_id: "f1" }, { kind: "output", node_id: "p1" }] }, children: [] },
    ] as unknown as NodeTree[];
    const steps = buildSteps(tree);
    expect(steps.map((step) => step.id)).toEqual(["p1", "p2"]);
    expect(steps[1].uses).toEqual([{ kind: "file", node_id: "f1" }, { kind: "output", node_id: "p1" }]);
    expect(tileLinksOf(steps, [{ id: "f1", name: "notes.md", madeBy: "p1" }]).map((link) => [link.from, link.to, link.carries])).toContainEqual(["p1", "p2", "f1"]);
  });
});
