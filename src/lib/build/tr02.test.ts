// TR-02: one home per piece. The CLI build under the tile rule has 17 steps, what each step made sits inside it, and every place
// that shows a step count reads the same number.
import { describe, expect, it } from "vitest";

import { stepsOf, tileLabelsOf } from "@/pages/site/openbuilds/postModel";
import type { CardNode } from "@/lib/openbuilds/cardWork";

import { MAP_VISUALISER_BUILDS, MAP_VISUALISER_LEGACY } from "../../../e2e/fixtures/map-visualiser";
import { storedCountsOf } from "./buildCounts";
import { totalsOf } from "./compare";
import { buildSteps, numberedSteps, sessionGroups, shownGroups, withSentWith, type Step } from "./graph";
import { sessionsMetaOf, storedWorkstreamsOf } from "./making";
import { nestNodes } from "./nodes";
import { placementOf } from "./placement";
import { countsOfSteps, piecePlacesOfRows, stepAndOutputCounts, stepAndOutputCountsOfRows, stepCountWords } from "./stepGroups";
import type { BuildNode, NodeTree } from "./types";
import { windowEyebrowOf } from "./windowPlace";

const cli = MAP_VISUALISER_BUILDS.cli;
const rows = cli.nodes as unknown as BuildNode[];
const tree = nestNodes(rows);
const steps = buildSteps(tree);
const making = cli.build.making as never as { session_order: string[] };
const groups = sessionGroups(steps, [], {}, sessionsMetaOf(making), making.session_order, storedWorkstreamsOf(making));
const named = (title: string): Step => steps.find((step) => step.title === title) as Step;

const node = (id: string, position: number, type: string, payload: Record<string, unknown> = {}, children: NodeTree[] = []): NodeTree =>
  ({ id, build_id: "b", parent_id: null, position, type, title: null, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children }) as unknown as NodeTree;
const shape = (list: readonly Step[]) => list.map((step) => [step.id, step.number, (step.made ?? []).map((piece) => [piece.id, piece.number])]);

describe("the CLI build (TR-02 Part 4)", () => {
  it("has 9 sessions and 17 steps, and Session 3 has 3 steps and 7 outputs", () => {
    expect(shownGroups(groups)).toHaveLength(9);
    expect(steps.map((step) => step.number)).toEqual(Array.from({ length: 17 }, (_, i) => String(i + 1)));
    const third = shownGroups(groups)[2];
    expect(stepCountWords(countsOfSteps(steps.filter((step) => third.stepNumbers.includes(step.number))))).toBe("3 steps · 7 outputs");
  });

  it("numbers no made piece as a step, and draws schema.ts once, as 4.2", () => {
    expect(steps.some((step) => ["code", "file", "command", "text"].includes(step.kind))).toBe(false);
    const all = steps.flatMap(withSentWith);
    expect(new Set(all.map((step) => step.id)).size).toBe(all.length);
    expect(all.filter((step) => step.title === "src/config/schema.ts" || step.filename === "src/config/schema.ts").map((step) => step.number)).toEqual(["4.2"]);
    expect(named("Add the migration from v1 files").made?.map((piece) => [piece.number, piece.kind])).toEqual([["5.1", "text"], ["5.2", "code"], ["5.3", "command"], ["5.4", "command"], ["5.5", "command"]]);
  });

  it("places every made piece in its step", () => {
    const placed = placementOf(tree);
    for (const step of steps) for (const piece of step.made ?? []) expect(placed.get(piece.id)).toEqual({ sits: "output", step: step.id });
  });

  it("says where a piece is: 4.2 · Code · Step 4", () => {
    const step = named("Write the schema from the audit");
    expect(windowEyebrowOf(step)).toBe("Step 4 · Prompt");
    expect(windowEyebrowOf(step.made?.[1] as Step)).toBe("4.2 · Code · Step 4");
  });

  it("counts the same in every place", () => {
    const counts = stepAndOutputCounts(tree);
    expect(counts).toEqual(countsOfSteps(steps));
    expect(stepAndOutputCountsOfRows(rows)).toEqual(counts);
    expect(counts.steps).toBe(17);
    expect(storedCountsOf(steps, groups, storedWorkstreamsOf(making)).step_count).toBe(17);
    expect(totalsOf({ steps, groups, models: [] } as never).steps).toBe(17);
    expect(numberedSteps(rows)).toHaveLength(17);
    const cards = rows.map((row) => ({ ...row, ...(row.payload as object) })) as unknown as CardNode[];
    expect(stepsOf(cards)).toHaveLength(17);
    expect(shownGroups(groups).reduce((sum, group) => sum + group.stepNumbers.length, 0)).toBe(17);
  });

  it("numbers a post's and a card's pieces as the page does", () => {
    const places = piecePlacesOfRows(rows);
    for (const step of steps) for (const piece of withSentWith(step)) expect(places.get(piece.id)?.number, piece.id).toBe(piece.number);
    const cards = rows.map((row) => ({ ...row, ...(row.payload as object) })) as unknown as CardNode[];
    expect(tileLabelsOf(cards).get(named("Write the schema from the audit").made?.[1].id as string)).toBe("4.2 · Code · Step 4");
  });
});

describe("old builds, with nothing that says which prompt made a piece (TR-02 Part 1)", () => {
  const prompt = (id: string, position: number, extra: Record<string, unknown> = {}) => node(id, position, "prompt", { text: "Go", session: "s1", ...extra });

  it("reads code straight after a prompt as its output only when the code says the AI wrote it", () => {
    expect(shape(buildSteps([prompt("p1", 1), node("c1", 2, "code", { session: "s1", source: "x", changed_after: "none" }), prompt("p2", 3)]))).toEqual([["p1", "1", [["c1", "1.1"]]], ["p2", "2", []]]);
    for (const changed_after of [undefined, "unsure"])
      expect(shape(buildSteps([prompt("p1", 1), node("c1", 2, "code", { session: "s1", source: "x", ...(changed_after ? { changed_after } : null) })]))).toEqual([["p1", "1", []], ["c1", "2", []]]);
  });

  it("never guesses across a step, or into another session, and never takes code the prompt was given", () => {
    const made = { source: "x", changed_after: "none" };
    expect(buildSteps([prompt("p1", 1), node("m1", 2, "manual_step", { session: "s1", text: "By hand" }), node("c1", 3, "code", { session: "s1", ...made })]).map((step) => step.id)).toEqual(["p1", "m1", "c1"]);
    expect(buildSteps([prompt("p1", 1), node("c1", 2, "code", { session: "s2", ...made })]).map((step) => step.id)).toEqual(["p1", "c1"]);
    expect(buildSteps([prompt("p1", 1, { uses: [{ kind: "output", node_id: "c1" }] }), node("c1", 2, "code", { session: "s1", ...made })]).map((step) => step.id)).toEqual(["p1", "c1"]);
  });

  it("reads the legacy CLI build with no made_by as it did before: every made file a step", () => {
    const bare = (MAP_VISUALISER_LEGACY.cli.nodes as unknown as BuildNode[]).map((row) => {
      const { made_by: _made, ...payload } = row.payload as Record<string, unknown>;
      return { ...row, payload } as BuildNode;
    });
    const read = buildSteps(nestNodes(bare));
    expect(read.flatMap((step) => step.made ?? [])).toEqual([]);
    expect(read).toHaveLength(bare.filter((row) => row.parent_id === null).length);
  });
});
