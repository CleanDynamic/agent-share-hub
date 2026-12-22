/* CN-07 (H34): an import arrives tagged. A file one step made and a later step reads is that step's input, so both ends are drawn. */

import { describe, expect, it } from "vitest";

import { FILE_TYPE, buildSteps, madeFileNamesOf, madeFilesOf } from "./graph";
import { filesByHash, groupRows, madeFilesNamed, madeNamesOfSession, rowsOfGroups, type ImportItem, type PromptGroup } from "./importGroups";
import { stepEdgesOf } from "./stepEdges";
import type { NodeTree } from "./types";

const HASH = "a".repeat(64);
const item = (role: ImportItem["role"], name: string, over: Partial<ImportItem> = {}): ImportItem => ({ role, name, text: null, mime: null, size: null, hash: null, ...over });
const prompt = (index: number, text: string, items: ImportItem[] = []): PromptGroup => ({ text, reply: null, sourceRef: { source: "claude", session_id: "s", index }, items });

function rowsOf(prompts: PromptGroup[], over: Partial<Parameters<typeof groupRows>[0]> = {}) {
  let n = 0;
  return groupRows({ buildId: "b", importId: "imp", model: null, prompts, from: 1, newId: () => `id-${++n}`, ...over });
}
const treeOf = (prompts: PromptGroup[]) => rowsOfGroups(rowsOf(prompts)).map((row) => ({ ...row, note: null, event_id: null, children: [] }) as unknown as NodeTree);
const usesAt = (rows: ReturnType<typeof rowsOf>, at: number) => (rows[at].prompt.payload as { uses?: { node_id: string }[] }).uses?.map((use) => use.node_id) ?? [];

describe("CN-07: a made file a later step reads", () => {
  it("is tagged on the reader, and the maker's output says Used in", () => {
    const tree = treeOf([prompt(1, "Write the routing plan", [item("made", "routing-plan.md")]), prompt(3, "Build the router from routing-plan.md.")]);
    const steps = buildSteps(tree);
    const ctx = { steps, names: Object.fromEntries(madeFileNamesOf(tree)) };
    const [maker, reader] = steps;
    expect(stepEdgesOf(reader, ctx).inputs.map((row) => row.name)).toEqual(["routing-plan.md"]);
    const made = [...madeFilesOf(tree)].filter(([, step]) => step === maker.id).map(([id]) => ({ id, name: ctx.names[id] }));
    expect(stepEdgesOf(maker, ctx, made).outputs.map((row) => [row.name, row.usedIn])).toEqual([["routing-plan.md", ["2"]]]);
  });

  it("is the made file, not a copy, when the same content is sent again", () => {
    const rows = rowsOf([prompt(1, "Make it", [item("made", "plan.md", { hash: HASH })]), prompt(3, "Use this", [item("sent", "renamed.md", { hash: HASH })])]);
    expect(usesAt(rows, 1)).toEqual([rows[0].files[0].id]);
    expect(rows[1].files).toEqual([]);
    expect(rows[1].prompt.payload).not.toHaveProperty("sent_again");
  });

  it("is the latest file of that name", () => {
    const rows = rowsOf([prompt(1, "a", [item("made", "plan.md")]), prompt(3, "b", [item("made", "plan.md")]), prompt(5, "Follow plan.md")]);
    expect(usesAt(rows, 2)).toEqual([rows[1].files[0].id]);
  });

  it("is never the step's own file, nor one made later, nor part of another name", () => {
    const rows = rowsOf([prompt(1, "Write plan.md", [item("made", "plan.md")]), prompt(3, "Open old-plan.md and plan.md.bak"), prompt(5, "Read notes.md"), prompt(7, "Write it", [item("made", "notes.md")])]);
    expect(rows.map((_, at) => usesAt(rows, at))).toEqual([[], [], [], []]);
  });

  it("leaves a file of the same name the builder sent, whose content can't be told, as their own", () => {
    const rows = rowsOf([prompt(1, "Make it", [item("made", "plan.md")]), prompt(3, "I changed plan.md", [item("sent", "plan.md")])]);
    expect(usesAt(rows, 1)).toEqual([rows[1].files[0].id]);
  });

  it("reaches into the build's earlier sessions only when every step stands before this one", () => {
    const known = filesByHash([{ id: "old", type: FILE_TYPE, parent_id: null, position: 1, source_ref: { content_hash: HASH } }]);
    const again = [prompt(1, "Use this", [item("sent", "plan.md", { hash: HASH })])];
    expect(usesAt(rowsOf(again, { known, knownMade: new Set(["old"]) }), 0)).toEqual(["old"]);
    expect(rowsOf(again, { known })[0].prompt.payload).toMatchObject({ sent_again: [{ node_id: "old", at: 0 }] });
  });

  it("reads one session's made files for a prompt added alone", () => {
    const tree = treeOf([prompt(1, "Write it", [item("made", "Plan.md")])]);
    const names = madeNamesOfSession(tree, "imp");
    expect(madeFilesNamed("Now follow plan.md", names)).toEqual([tree[1].id]);
    expect(madeFilesNamed("Now follow plan.md", names, ["plan.md"])).toEqual([]);
    expect(madeNamesOfSession(tree, "another").size).toBe(0);
  });
});
