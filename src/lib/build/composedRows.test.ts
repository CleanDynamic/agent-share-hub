/* MC-06 Part 4: a composed iht document, stored as public.create_composed_draft lays out its rows, opens in the composer with the
   same steps, and every piece the document names a maker for sits inside that step: none is drawn as a step.

   The rows are the fixture supabase/tests/mc06-iht-rows.json (draftOf's rows of the iht example, which the SQL test writes from).
   This lays them out the way the function does (a step at the top with its session; a sent piece nested in its step; a made piece
   at the top with payload.made_by; setup with payload.setup) and reads them with the composer's own buildSteps. */

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { buildSteps } from "./graph";
import type { NodeTree } from "./types";

interface Row {
  key: string;
  type: string;
  title: string | null;
  parent: string | null;
  made_by: string | null;
  session: string | null;
  position: number | null;
  payload: Record<string, unknown>;
  setup: string | null;
  uses: Array<{ kind: string; key: string }>;
}

const { rows } = JSON.parse(readFileSync("supabase/tests/mc06-iht-rows.json", "utf8")) as { rows: { nodes: Row[]; sessions: Array<{ key: string }> } };
const STEP_TYPES = new Set(["prompt", "manual_step", "eval_run"]);

const id = (key: string) => `id-${key}`;
const sessionKey = (key: string) => `typed-${key}`;

/** The rows as the function writes them, read back as the composer's tree. */
function stored(): NodeTree[] {
  const byId = new Map<string, NodeTree>();
  let top = 0;
  for (const n of [...rows.nodes].sort((a, b) => Number(a.parent !== null) - Number(b.parent !== null))) {
    const payload: Record<string, unknown> = { ...n.payload };
    if (n.session) payload.session = sessionKey(n.session);
    if (n.made_by) payload.made_by = id(n.made_by);
    if (n.uses.length) payload.uses = n.uses.map((u) => ({ kind: u.kind, node_id: id(u.key) }));
    if (n.setup) payload.setup = { session: sessionKey(n.session ?? ""), kind: n.setup };
    byId.set(id(n.key), {
      id: id(n.key), build_id: "b", parent_id: n.parent ? id(n.parent) : null, position: n.parent ? (n.position ?? 0) : ++top,
      type: n.type, title: n.title, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "2026-12-18T14:06:00Z", children: [],
    } as unknown as NodeTree);
  }
  const roots: NodeTree[] = [];
  for (const node of byId.values()) (node.parent_id ? byId.get(node.parent_id)!.children : roots).push(node);
  return roots;
}

describe("MC-06 a composed draft in the composer", () => {
  const steps = buildSteps(stored());
  const stepIds = new Set(steps.map((s) => s.id));

  it("has every step of the document, in order, each in its session", () => {
    const docSteps = rows.nodes.filter((n) => STEP_TYPES.has(n.type) && n.parent === null);
    for (const n of docSteps) expect(stepIds.has(id(n.key)), n.key).toBe(true);
    const inOrder = steps.filter((s) => docSteps.some((n) => id(n.key) === s.id)).map((s) => s.id);
    expect(inOrder).toEqual(docSteps.map((n) => id(n.key)));
    for (const s of steps) {
      const row = rows.nodes.find((n) => id(n.key) === s.id)!;
      expect(s.session, row.key).toBe(sessionKey(row.session!));
    }
  });

  it("draws no piece with a maker, nothing sent with a step and no setup as a step", () => {
    for (const n of rows.nodes) {
      if (n.made_by || n.parent || n.setup || n.type === "result") expect(stepIds.has(id(n.key)), n.key).toBe(false);
    }
  });

  it("shows each piece sent with a step inside that step", () => {
    for (const n of rows.nodes.filter((r) => r.parent && STEP_TYPES.has(rows.nodes.find((p) => p.key === r.parent)!.type))) {
      const step = steps.find((s) => s.id === id(n.parent!))!;
      expect((step.sentWith ?? []).map((x) => x.id), n.key).toContain(id(n.key));
    }
  });

  it("draws as a step only what the document gives no maker for (the two pieces the checker lists as gaps)", () => {
    const extra = steps.filter((s) => !STEP_TYPES.has(rows.nodes.find((n) => id(n.key) === s.id)!.type)).map((s) => s.id);
    expect(extra).toEqual([id("rollout-agent"), id("rollout-decision")]);
  });
});
