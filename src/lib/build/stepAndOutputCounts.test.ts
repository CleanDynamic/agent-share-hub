// TR-02 Part 3: one count of steps and outputs, and every place that says one reads it.

import { describe, expect, it } from "vitest";

import { nestNodes } from "@/lib/build/nodes";
import { tilesOf } from "@/components/post/postCardModel";
import type { CardNode } from "@/lib/openbuilds/cardWork";
import { readerViewOf } from "@/pages/site/build/readerView";

import { MAP_VISUALISER_BUILDS, MAP_VISUALISER_LEGACY } from "../../../e2e/fixtures/map-visualiser";
import { storedCountsOf } from "./buildCounts";
import { totalsOf } from "./compare";
import { buildSteps, sessionGroups } from "./graph";
import { lightFieldsOf, rowNumbersOf } from "./lightRows";
import { refGroups } from "./postRefs";
import { countsOfSteps, countsWords, stepAndOutputCounts } from "./stepAndOutputCounts";
import { groupOutputs, groupPlaces, stepGroups } from "./stepGroups";
import type { BuildNode } from "./types";

const rowsOf = (nodes: readonly unknown[]) => nodes as (BuildNode & { payload: Record<string, unknown> })[];
/** The rows as a feed card reads them: a few columns, no tree. */
const cardRows = (nodes: readonly unknown[]) => rowsOf(nodes).map((row) => ({ ...lightFieldsOf(row.payload), id: row.id, build_id: row.build_id, parent_id: row.parent_id, type: row.type, title: row.title, position: row.position, is_gap: false, source_ref: row.source_ref }) as CardNode);

const CLI = MAP_VISUALISER_BUILDS["cli-plain"];
const tree = nestNodes(rowsOf(CLI.nodes) as BuildNode[]);
const making = CLI.build.making as unknown as Record<string, never>;

describe("stepAndOutputCounts (TR-02)", () => {
  it("counts 17 steps in the CLI build, and no outputs among them", () => {
    expect(stepAndOutputCounts(tree)).toEqual({ steps: 17, outputs: 18 });
  });

  it("counts Session 3 as 3 steps · 7 outputs", () => {
    const session = rowsOf(CLI.nodes).find((row) => row.title === "Write the schema from the audit")!.payload.session;
    const steps = buildSteps(tree).filter((step) => step.session === session);
    expect(countsWords(countsOfSteps(steps, groupOutputs(stepGroups(tree))))).toBe("3 steps · 7 outputs");
  });

  it("says one step and one output in the singular, and no outputs when there are none", () => {
    expect(countsWords({ steps: 1, outputs: 1 })).toBe("1 step · 1 output");
    expect(countsWords({ steps: 2, outputs: 0 })).toBe("2 steps");
  });

  for (const [name, build] of [["the CLI build", MAP_VISUALISER_BUILDS["cli-plain"]], ["its legacy copy", MAP_VISUALISER_LEGACY.cli], ["the newsletter build", MAP_VISUALISER_BUILDS.newsletter]] as const) {
    it(`is the same everywhere for ${name}`, () => {
      const nested = nestNodes(rowsOf(build.nodes) as BuildNode[]);
      const { steps } = stepAndOutputCounts(nested);
      const read = buildSteps(nested);
      const stored = build.build.making as unknown as { sessions?: never[]; session_tools?: Record<string, string> };
      const groups = sessionGroups(read, stored.sessions ?? [], stored.session_tools ?? {});
      expect(storedCountsOf(read, groups, []).step_count).toBe(steps);
      expect(readerViewOf({ making: build.build.making as never }, nested, new Map())!.counts).toContain(`${steps} steps`);
      expect(tilesOf(cardRows(build.nodes), null).count).toBe(steps);
      expect(totalsOf({ steps: read, groups, models: [] } as never).steps).toBe(steps);
      const inSessions = refGroups({ steps: read, groups }).flatMap((group) => group.entries).filter((entry) => entry.kind === "Session").map((entry) => Number(/(\d+) steps?/.exec(entry.body ?? "")?.[1] ?? 0));
      if (inSessions.length > 0) expect(inSessions.reduce((sum, n) => sum + n, 0)).toBe(steps);
    });
  }
});

describe("one number per piece (TR-02 Part 2)", () => {
  const places = groupPlaces(stepGroups(tree));
  const byName = (name: string) => [...places.values()].filter((place) => place.piece.name === name);

  it("numbers the plan 4.1 and schema.ts 4.2, once, and no code as a step", () => {
    const schema = rowsOf(CLI.nodes).filter((row) => row.payload.filename === "src/config/schema.ts");
    expect(places.get(schema[0].id)?.piece).toMatchObject({ number: "4.2", role: "output", eyebrow: expect.stringMatching(/^Code · TypeScript · \d+ lines$/) });
    expect(byName("One typed schema, then the commands").map((place) => [place.piece.number, place.piece.eyebrow])).toEqual([["4.1", "Plan · Proposed approach"]]);
    expect(buildSteps(tree).some((step) => step.kind === "code" && step.codeView?.role === "made")).toBe(false);
    expect(stepGroups(tree).flatMap((group) => group.pieces).filter((piece) => piece.id === schema[0].id)).toHaveLength(1);
  });

  it("keeps the recorded order: the revision, the migration, then three commands", () => {
    const step = rowsOf(CLI.nodes).find((row) => row.title === "Add the migration from v1 files")!;
    expect(groupOutputs(stepGroups(tree))[step.id].map((one) => [one.number, one.eyebrow?.split(" · ")[0]])).toEqual([["5.1", "Plan"], ["5.2", "Code"], ["5.3", "Command"], ["5.4", "Command"], ["5.5", "Command"]]);
  });

  it("gives a flat row the number the page gives it", () => {
    const flat = rowNumbersOf(cardRows(CLI.nodes));
    for (const [id, place] of places) expect(flat.get(id)?.number, id).toBe(place.piece.number);
  });
});

