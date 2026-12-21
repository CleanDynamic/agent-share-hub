// ST-01 Part 2: the step viewer's items on the example build (BP-00), against design/reference/step-viewer/source/steps.json.
//
// steps.json numbers 22 steps and the page numbers 19: since WD-11 code a step made is that step's output (6.3), not a step. The
// page's numbering wins, so every number of steps.json is read through PAGE below.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import type { BuildComment } from "@/lib/social/types";
import type { Making } from "./making";
import { nestNodes } from "./nodes";
import { stepViewerItemsOf, type StepViewerLink, type StepViewerResult, type StepViewerStep } from "./stepViewer";
import type { NodeTree } from "./types";
import { COMMENTS, N, build, making, nodes } from "../../../e2e/build-page/build";

interface ReferenceStep {
  n: number;
  kind: string;
  title: string;
  session: number;
  harness: string;
  date: string;
  model: string | null;
  sent: { n: string; name: string }[];
  uses: { n: number; name: string }[];
  made: { n: number; name: string }[];
  madeBy?: number;
  usedIn: number[];
}
const reference = JSON.parse(readFileSync(resolve(__dirname, "../../../design/reference/step-viewer/source/steps.json"), "utf8")) as { steps: ReferenceStep[]; result: string };

/** steps.json's number to the page's. */
const PAGE: Record<number, string> = {
  1: "1", 2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 7: "6.3", 8: "7", 9: "8", 10: "9", 11: "9.2", 12: "10", 13: "10.2",
  14: "11", 15: "12", 16: "13", 17: "14", 18: "15", 19: "16", 20: "17", 21: "18", 22: "19",
};
/** steps.json's kind words that the page says another way. */
const KIND: Record<string, string> = { Connection: "Tool", "Done by hand": "Manual step" };

const tree = nestNodes(nodes as never) as NodeTree[];
const comments = COMMENTS.map((row) => ({ id: row.id, buildId: row.build_id, nodeId: row.node_id, parentId: row.parent_id, authorId: row.author_id, body: row.body, workKind: row.work_kind, isHidden: row.is_hidden, deletedAt: row.deleted_at })) as unknown as BuildComment[];
const read = (rows: readonly BuildComment[] = comments, from: readonly NodeTree[] = tree) => stepViewerItemsOf(from, { title: build.title, making: making as unknown as Making }, rows);

const items = read();
const steps = items.filter((item): item is StepViewerStep => item.kind === "step");
const step = (number: string) => steps.find((item) => item.number === number) as StepViewerStep;
const said = (links: readonly StepViewerLink[]) => links.map((link) => [link.number, link.name]);
const numbers = (links: readonly StepViewerLink[]) => links.map((link) => link.number);

describe("stepViewerItemsOf on the example build", () => {
  it("is the page's 19 steps in order, then the Result", () => {
    expect(items).toHaveLength(20);
    expect(steps.map((item) => item.number)).toEqual(Array.from({ length: 19 }, (_, i) => String(i + 1)));
    expect(items[19].kind).toBe("result");
  });

  const kept = reference.steps.filter((one) => !PAGE[one.n].includes("."));
  it("keeps every step of steps.json but the three pieces of code a step made", () => {
    expect(reference.steps.filter((one) => !kept.includes(one)).map((one) => [one.n, one.kind])).toEqual([[7, "Code"], [11, "Code"], [13, "Code"]]);
  });

  it.each(kept)("reads step $n of steps.json, $title", (one) => {
    const item = step(PAGE[one.n]);
    expect(item.title).toBe(one.title);
    expect(item.kindWord).toBe(KIND[one.kind] ?? one.kind);
    expect(item.model).toBe(one.model);
    expect(item.place).toEqual({ session: one.session, harness: one.harness, day: one.date, at: Number(PAGE[one.n]), of: 19 });
    expect(said(item.sentWith)).toEqual([...one.sent.map((piece) => [piece.n, piece.name]), ...one.uses.map((use) => [PAGE[use.n], use.name])]);
    expect(said(item.made)).toEqual(one.made.map((made) => [PAGE[made.n], made.name]));
    expect(item.madeBy?.number).toBe(one.madeBy ? PAGE[one.madeBy] : undefined);
    expect(numbers(item.usedIn)).toEqual(one.usedIn.map((n) => PAGE[n]));
  });

  it("says Step 6 as the reference does, in the page's numbers", () => {
    const six = step("6");
    expect([six.place.session, six.place.harness]).toEqual([3, "Claude Code"]);
    expect(said(six.sentWith)).toEqual([["6.2", "planning-desk/iht-engine"], ["3", "iht-rules-2026-27.md"], ["5", "estates-clean.csv"]]);
    expect(said(six.made)).toEqual([["6.3", "src/engine/iht.ts"]]);
    expect(numbers(six.usedIn)).toEqual(["7", "8", "9", "10", "11"]);
    expect(six.counts).toEqual({ comments: 0, suggestions: 1 });
  });

  it("moves the viewer to a step, and to no piece inside one", () => {
    const [repo, rules] = step("6").sentWith;
    expect([repo.id, repo.item]).toEqual([N[8], null]);
    expect([rules.id, rules.item]).toEqual([N[3], N[3]]);
    expect(step("6").made[0]).toMatchObject({ id: N[10], item: null });
  });

  it("says which step made a file", () => {
    expect(step("3").madeBy).toMatchObject({ number: "2", item: N[2] });
    expect(step("6").madeBy).toBeNull();
  });

  it("starts Step 4's Sent with it with 4.2 and 4.3", () => {
    expect(numbers(step("4").sentWith).slice(0, 2)).toEqual(["4.2", "4.3"]);
  });

  it("gives a step with none of these empty lists", () => {
    expect(step("1")).toMatchObject({ sentWith: [], made: [], madeBy: null, usedIn: [], counts: { comments: 0, suggestions: 0 } });
  });

  it("ends with the build's Result", () => {
    expect(items[19]).toEqual({ kind: "result", id: N[26], text: reference.result, buildTitle: build.title, steps: 19, comments: 3 });
  });
});

describe("what the example build has none of", () => {
  it("counts no deleted and no hidden comment", () => {
    const [first] = comments;
    const more = [...comments, { ...first, id: "a", nodeId: N[9] }, { ...first, id: "b", nodeId: N[9], deletedAt: "2026-12-03T10:00:00Z" }, { ...first, id: "c", nodeId: N[9], isHidden: true }];
    const read6 = read(more);
    expect((read6[5] as StepViewerStep).counts).toEqual({ comments: 1, suggestions: 1 });
    expect((read6[19] as StepViewerResult).comments).toBe(4);
  });

  it("shows the result the builder marked main, and still ends with a Result when there is none", () => {
    const result = tree.find((node) => node.id === N[26]) as NodeTree;
    const other = { ...result, id: "main", payload: { summary: "The main one", counts: true, main: true } } as NodeTree;
    expect(read(comments, [...tree, other]).at(-1)).toMatchObject({ id: "main", text: "The main one" });
    expect(read(comments, tree.filter((node) => node !== result)).at(-1)).toMatchObject({ kind: "result", id: null, text: null, steps: 19 });
  });

  it("leaves out an earlier step that uses a later one, and says a step once", () => {
    const moved = tree.map((node) => (node.id === N[2] ? ({ ...node, payload: { ...(node.payload as object), uses: [{ kind: "output", node_id: N[9] }] } } as NodeTree) : node));
    const again = read(comments, moved).filter((item): item is StepViewerStep => item.kind === "step");
    expect(numbers(again[5].usedIn)).toEqual(["7", "8", "9", "10", "11"]);
    expect(numbers(again[1].usedIn)).toEqual(["4", "6"]);
  });
});
