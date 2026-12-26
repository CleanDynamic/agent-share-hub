// ST-01 Part 2: the step viewer's items on the example build (BP-00), against design/reference/step-viewer/source/steps.json.
//
// steps.json numbers every node a step of its own. The page does not (code a step made is that step's output, and TR-02 moves made
// files inside their step too), and the page's numbering wins. So no number or total is written here: each number of steps.json is
// read as its node, and the node's number is the page's own.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import type { BuildComment } from "@/lib/social/types";
import { buildSteps } from "./graph";
import type { Making } from "./making";
import { nestNodes } from "./nodes";
import { readSessionsOf } from "./readSession";
import { stepViewerItemsOf, type StepViewerLink, type StepViewerResult, type StepViewerStep } from "./stepViewer";
import { groupPlaces, shownNumberOf, stepGroups } from "./stepGroups";
import type { NodeTree } from "./types";
import { readerViewOf } from "@/pages/site/build/readerView";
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

/** steps.json's number to the fixture's node, as `make-steps.py.txt` has it: its steps but the nested 4, 5 and 8, in order. */
const NODE = [1, 2, 3, 6, 7, ...Array.from({ length: 17 }, (_, i) => i + 9)].map((n) => N[n]);
const nodeOf = (n: number) => NODE[n - 1];
/** steps.json's kind words that the page says another way. */
const KIND: Record<string, string> = { Connection: "Tool", "Done by hand": "Manual step" };

const tree = nestNodes(nodes as never) as NodeTree[];
const comments = COMMENTS.map((row) => ({ id: row.id, buildId: row.build_id, nodeId: row.node_id, parentId: row.parent_id, authorId: row.author_id, body: row.body, workKind: row.work_kind, isHidden: row.is_hidden, deletedAt: row.deleted_at })) as unknown as BuildComment[];
/** The page's numbering: its steps, and each piece's place in its step's group. */
const pageSteps = buildSteps(tree);
const places = groupPlaces(stepGroups(tree));
const numberOf = (id: string) => pageSteps.find((step) => step.id === id)?.number ?? shownNumberOf(places.get(id)!);
const page = (n: number) => numberOf(nodeOf(n));
const read = (rows: readonly BuildComment[] = comments, from: readonly NodeTree[] = tree) => stepViewerItemsOf(from, { title: build.title, making: making as unknown as Making }, rows);

const items = read();
const SESSIONS = readSessionsOf(readerViewOf({ making: making as never }, tree, new Map())!);
const steps = items.filter((item): item is StepViewerStep => item.kind === "step");
const step = (id: string) => steps.find((item) => item.id === id) as StepViewerStep;
const said = (links: readonly StepViewerLink[]) => links.map((link) => [link.number, link.name]);
const numbers = (links: readonly StepViewerLink[]) => links.map((link) => link.number);

describe("stepViewerItemsOf on the example build", () => {
  it("is the page's steps in order, then the Result", () => {
    expect(steps.map((item) => [item.id, item.number])).toEqual(pageSteps.map((one) => [one.id, one.number]));
    expect(items.map((item) => item.kind)).toEqual([...pageSteps.map(() => "step"), "result"]);
  });

  const kept = reference.steps.filter((one) => pageSteps.some((step) => step.id === nodeOf(one.n)));
  it("shows a step of steps.json that is no item as what its maker made", () => {
    const rest = reference.steps.filter((one) => !kept.includes(one));
    expect(rest.map((one) => one.title)).toContain("src/engine/iht.ts");
    for (const one of rest) expect(step(nodeOf(one.madeBy!)).made).toContainEqual({ id: nodeOf(one.n), number: page(one.n), name: one.title, item: null });
  });

  it.each(kept)("reads step $n of steps.json, $title", (one) => {
    const item = step(nodeOf(one.n));
    expect(item.title).toBe(one.title);
    expect(item.kindWord).toBe(KIND[one.kind] ?? one.kind);
    expect(item.model).toBe(one.model);
    const { sessionKey, ...place } = item.place;
    // RP-08: the key is that of the session with this number.
    expect(SESSIONS.find((session) => session.key === sessionKey)?.number).toBe(one.session);
    expect(place).toEqual({ session: one.session, harness: one.harness, day: one.date, at: pageSteps.findIndex((step) => step.id === item.id) + 1, of: pageSteps.length });
    expect(said(item.sentWith)).toEqual([...one.sent.map((piece) => [`${item.number}.${Number(piece.n.split(".")[1]) - 1}`, piece.name]), ...one.uses.map((use) => [page(use.n), use.name])]);
    expect(said(item.made)).toEqual(one.made.map((made) => [page(made.n), made.name]));
    expect(item.madeBy?.number).toBe(one.madeBy ? page(one.madeBy) : undefined);
    expect(numbers(item.usedIn)).toEqual(one.usedIn.map(page));
  });

  it("says Step 6 as the reference does, in the page's numbers", () => {
    const six = step(N[9]);
    expect([six.place.session, six.place.harness]).toEqual([3, "Claude Code"]);
    expect(said(six.sentWith)).toEqual([[numberOf(N[8]), "planning-desk/iht-engine"], [numberOf(N[3]), "iht-rules-2026-27.md"], [numberOf(N[7]), "estates-clean.csv"]]);
    expect(said(six.made)).toEqual([[numberOf(N[10]), "src/engine/iht.ts"]]);
    expect(numbers(six.usedIn)).toEqual([11, 12, 13, 15, 17].map((n) => numberOf(N[n])));
    expect(six.counts).toEqual({ comments: 0, suggestions: 1 });
  });

  it("moves the viewer to a step, and to no piece inside one", () => {
    const six = step(N[9]);
    const itemOf = (id: string) => (steps.some((one) => one.id === id) ? id : null);
    for (const link of [...six.sentWith, ...six.made]) expect(link.item).toBe(itemOf(link.id));
    expect([six.sentWith[0].item, six.made[0].item]).toEqual([null, null]);
    expect(six.usedIn.map((link) => link.item)).toEqual(six.usedIn.map((link) => link.id));
  });

  it("starts Step 4's Sent with it with its two datasets", () => {
    expect(numbers(step(N[6]).sentWith).slice(0, 2)).toEqual([numberOf(N[4]), numberOf(N[5])]);
  });

  it("gives a step with none of these empty lists", () => {
    expect(step(N[1])).toMatchObject({ sentWith: [], made: [], madeBy: null, usedIn: [], counts: { comments: 0, suggestions: 0 } });
  });

  it("ends with the build's Result", () => {
    expect(items.at(-1)).toEqual({ kind: "result", id: N[26], text: reference.result, buildTitle: build.title, steps: pageSteps.length, comments: 3 });
  });
});

describe("what the example build has none of", () => {
  it("counts no deleted and no hidden comment", () => {
    const [first] = comments;
    const more = [...comments, { ...first, id: "a", nodeId: N[9] }, { ...first, id: "b", nodeId: N[9], deletedAt: "2026-12-03T10:00:00Z" }, { ...first, id: "c", nodeId: N[9], isHidden: true }];
    const read6 = read(more);
    expect(read6.find((item): item is StepViewerStep => item.id === N[9])?.counts).toEqual({ comments: 1, suggestions: 1 });
    expect((read6.at(-1) as StepViewerResult).comments).toBe(4);
  });

  it("shows the result the builder marked main, and still ends with a Result when there is none", () => {
    const result = tree.find((node) => node.id === N[26]) as NodeTree;
    const other = { ...result, id: "main", payload: { summary: "The main one", counts: true, main: true } } as NodeTree;
    expect(read(comments, [...tree, other]).at(-1)).toMatchObject({ id: "main", text: "The main one" });
    expect(read(comments, tree.filter((node) => node !== result)).at(-1)).toMatchObject({ kind: "result", id: null, text: null, steps: pageSteps.length });
  });

  it("leaves out an earlier step that uses a later one, and says a step once", () => {
    const moved = tree.map((node) => (node.id === N[2] ? ({ ...node, payload: { ...(node.payload as object), uses: [{ kind: "output", node_id: N[9] }] } } as NodeTree) : node));
    const usedIn = (id: string) => read(comments, moved).find((item): item is StepViewerStep => item.id === id)?.usedIn.map((link) => link.id);
    expect(usedIn(N[9])).toEqual([11, 12, 13, 15, 17].map((n) => N[n]));
    expect(usedIn(N[2])).toEqual([N[6], N[9]]);
  });
});
