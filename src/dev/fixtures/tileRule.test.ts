// TR-00 Part 1: the Map visualiser's three made-up builds under the tile rule (design/reference/tile-rule/README.md), and the legacy
// copy that keeps the shape main stored before it. A step count here is `buildSteps`.
import { describe, expect, it } from "vitest";

import { buildSteps } from "@/lib/build/graph";
import { nestNodes } from "@/lib/build/nodes";

import { MAP_VISUALISER_BUILDS, MAP_VISUALISER_LEGACY, seedFor } from "../../../e2e/fixtures/map-visualiser";

type Row = { id: string; parent_id?: string | null; type: string; title: string | null; position: number; payload: Record<string, unknown> };
const rowsOf = (nodes: readonly Record<string, unknown>[]) => nodes as unknown as Row[];
const MADE = new Set(["code", "document", "command", "text"]);

describe("the fixture under the tile rule (TR-00 Part 1)", () => {
  for (const name of ["newsletter", "cli", "launch"] as const) {
    const rows = rowsOf(MAP_VISUALISER_BUILDS[name].nodes);
    const legacy = rowsOf(MAP_VISUALISER_LEGACY[name].nodes);

    describe(name, () => {
      it("says which step made every output, and its place in that step", () => {
        const steps = new Set(rows.filter((row) => !MADE.has(row.type)).map((row) => row.id));
        const made = rows.filter((row) => MADE.has(row.type));
        expect(made.length).toBeGreaterThan(0);
        const orders = new Map<string, number[]>();
        for (const row of made) {
          const by = row.payload.made_by as string;
          expect(steps.has(by), `${row.id} made_by`).toBe(true);
          orders.set(by, [...(orders.get(by) ?? []), row.payload.order as number]);
        }
        // LP-00: a subagent with an order is counted with the outputs of the step it is in, as its session recorded them.
        for (const row of rows) if (row.type === "agent_config" && row.parent_id && typeof row.payload.order === "number") orders.set(row.parent_id, [...(orders.get(row.parent_id) ?? []), row.payload.order]);
        for (const list of orders.values()) expect([...list].sort((a, b) => a - b)).toEqual(list.map((_, i) => i + 1));
      });

      it("draws no made file as a tile of its own", () => {
        for (const row of rows.filter((candidate) => candidate.type === "document")) expect(row.payload.step, row.id).toBeUndefined();
      });

      it("keeps every id main had for the same node, and gives the new pieces ids of their own", () => {
        const before = legacy.map((row) => row.id.replace(/^3000000(\d)/, (_, n) => `3000000${Number(n) - 5}`));
        const kept = rows.filter((row) => Number(row.id.slice(-12)) <= 500).map((row) => row.id);
        expect(kept).toEqual(before);
      });

      it("keeps the old shape in the legacy copy: made files are tiles, with no order and none of the new kinds", () => {
        expect(legacy.some((row) => row.type === "command" || row.type === "text")).toBe(false);
        for (const row of legacy.filter((candidate) => MADE.has(candidate.type))) expect(row.payload.order, row.id).toBeUndefined();
        for (const row of legacy.filter((candidate) => candidate.type === "document")) expect(row.payload.step).toBe(true);
        expect(legacy.some((row) => "tried_with" in row.payload || "workflow" in row.payload)).toBe(false);
        expect(seedFor(name, "legacy").builds).toEqual([MAP_VISUALISER_LEGACY[name].build]);
        expect(MAP_VISUALISER_LEGACY[name].build.id).not.toBe(MAP_VISUALISER_BUILDS[name].build.id);
      });
    });
  }

  it("counts 17 steps in the CLI build without the LP sample data, and in its legacy copy, whose files say which step made them (TR-02)", () => {
    expect(buildSteps(nestNodes(MAP_VISUALISER_BUILDS["cli-plain"].nodes as never))).toHaveLength(17);
    expect(buildSteps(nestNodes(MAP_VISUALISER_LEGACY.cli.nodes as never))).toHaveLength(17);
    expect(MAP_VISUALISER_BUILDS.cli.build.making.session_order).toHaveLength(9);
  });

  describe("the CLI build's Session 3", () => {
    const rows = rowsOf(MAP_VISUALISER_BUILDS.cli.nodes);
    const step = (title: string) => rows.find((row) => row.title === title) as Row;
    const inside = (id: string) => rows.filter((row) => row.payload.made_by === id).sort((a, b) => (a.payload.order as number) - (b.payload.order as number));
    const step4 = step("Write the schema from the audit");
    const step5 = step("Add the migration from v1 files");
    const check = step("Every v1 fixture loads");

    it("puts the plan, then the schema, inside Step 4", () => {
      const [plan, code] = inside(step4.id);
      expect([plan.type, code.type]).toEqual(["text", "code"]);
      expect(plan.payload).toMatchObject({ variant: "plan", heading: "One typed schema, then the commands", plan: { kind: "proposed_approach" } });
      expect((plan.payload.plan as { items: unknown[] }).items).toHaveLength(4);
      expect(code.payload.filename).toBe("src/config/schema.ts");
    });

    it("puts the revision, the migration and three commands, in that order, inside Step 5", () => {
      const pieces = inside(step5.id);
      expect(pieces.map((row) => row.type)).toEqual(["text", "code", "command", "command", "command"]);
      const [revision, , tsc, failed, passed] = pieces;
      expect((revision.payload.plan as { revision_of: string }).revision_of).toBe(inside(step4.id)[0].id);
      expect(tsc.payload).toMatchObject({ command: "npx tsc --noEmit", requested_by: "harness", end: { kind: "exit", code: 0 }, duration_ms: 3200 });
      expect(failed.payload).toMatchObject({ command: "npx vitest run test/migrate.test.ts", end: { kind: "exit", code: 1 }, duration_ms: 1800, output: { lines: 31 } });
      expect(passed.payload).toMatchObject({ command: "npx vitest run test/migrate.test.ts", end: { kind: "exit", code: 0 }, duration_ms: 1700 });
    });

    it("lists the two test runs on the Check, by id", () => {
      const commands = inside(step5.id).filter((row) => row.type === "command");
      expect(check.payload.tried_with).toEqual([commands[1].id, commands[2].id]);
    });
  });

  describe("the newsletter build's Step 7", () => {
    const rows = rowsOf(MAP_VISUALISER_BUILDS.newsletter.nodes);
    const send = rows.find((row) => row.title === "Send the approved issue with its cover") as Row;
    const workflow = rows.find((row) => row.payload.made_by === send.id) as Row;

    it("came back with a workflow file that says what it needs, credential names only", () => {
      expect(workflow.type).toBe("document");
      expect(workflow.payload).toMatchObject({ title: "Send the issue", order: 1, workflow: { platform: "n8n", importable: true } });
      const flow = workflow.payload.workflow as { nodes: { name: string; credential?: string }[]; to_use: { action: string; what: string }[] };
      expect(flow.nodes.map((node) => node.name)).toEqual(["Every Monday 07:00", "Get the approved page", "Approved?", "Create campaign", "Send campaign"]);
      expect(flow.to_use.map((use) => `${use.action} ${use.what}`)).toEqual(["connect Notion", "connect Mailchimp", "replace Database ID", "replace Audience ID"]);
      expect(flow.nodes.flatMap((node) => (node.credential ? [node.credential] : []))).toEqual(["Notion account", "Mailchimp account"]);
    });

    it("has 7 sessions", () => expect(MAP_VISUALISER_BUILDS.newsletter.build.making.session_order).toHaveLength(7));
  });
});
