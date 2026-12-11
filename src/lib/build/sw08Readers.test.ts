// SW-08 P4: the Team, Manual step and Check progressions' new keys (`on_finish`, `who`, `outcome`, `tests`) in Copy for AI and
// the export, the rebuild's comparison, the fork's copy, and the check's place line "Tests Step 2".

import { describe, expect, it } from "vitest";

import type { Json } from "@/integrations/supabase/types";

import { buildSteps } from "./graph";
import { testsLabelOfSteps } from "./placement";
import { toMarkdown, toPortable } from "./portable";
import { changeSet, serialiseChangeSet } from "./rebuild";
import { testsOf } from "./stepAnswers";
import type { BuildRecord, NodeTree } from "./types";

const A = "11111111-1111-4111-8111-111111111111";
const C = "22222222-2222-4222-8222-222222222222";
const P = "33333333-3333-4333-8333-333333333333";

function node(id: string, position: number, type: string, payload: Record<string, unknown>, title: string | null = null): NodeTree {
  return { id, build_id: "b", parent_id: null, position, type, title, note: null, payload: payload as Json, source_ref: null, event_id: null, is_gap: false, created_at: "2026-12-01T09:00:00Z", children: [] } as NodeTree;
}
const record = (nodes: NodeTree[], slug = "router"): BuildRecord =>
  ({ build: { id: slug, slug, title: "Router", outcome: null }, tree: nodes, tray: [], events: [], nodeTypes: [] }) as unknown as BuildRecord;

const prompt = () => node(P, 1, "prompt", { text: "Draft the reply" }, "Draft the reply");
const agent = () => node(A, 2, "agent_config", { model: "Opus 5.5" }, "Ticket router");
const check = (extra: Record<string, unknown> = {}) => node(C, 3, "eval_run", { tested: "Routes a refund", passing: "It reaches billing", passed: 38, total: 40, tests: A, ...extra }, "Routing check");

describe("the export writes tests and made_by as a path with the page's number", () => {
  const portable = (nodes: NodeTree[]) => toPortable(record(nodes), { exportedAt: new Date("2026-12-01T00:00:00Z") });

  it("the JSON holds the path, never the id", () => {
    const out = portable([prompt(), agent(), check()]);
    const written = out.nodes.find((entry) => entry.title === "Routing check");
    expect(written?.payload.tests).toBe("2");
    expect(JSON.stringify(out)).not.toContain(A);
  });

  it("Copy for AI reads Tests: the path, the title and the page's number", () => {
    const text = toMarkdown(portable([prompt(), agent(), check()]));
    expect(text).toMatch(/- Tests: 2\. Ticket router \(Step 2\)/);
    expect(text).not.toMatch(/rate|%/i);
  });

  it("made_by is written the same way", () => {
    const made = node("44444444-4444-4444-8444-444444444444", 4, "dataset", { description: "Tickets", made_by: A }, "tickets.csv");
    const out = portable([prompt(), agent(), made]);
    expect(out.nodes.find((entry) => entry.title === "tickets.csv")?.payload.made_by).toBe("2");
    expect(toMarkdown(out)).toMatch(/- Built in: 2\. Ticket router/);
  });

  it("a team's on_finish and a manual step's who and outcome, each under its label", () => {
    const team = node("55555555-5555-4555-8555-555555555555", 1, "team", { on_finish: { how: "lead_merges", detail: "One pull request" } }, "Newsletter");
    const manual = node("66666666-6666-4666-8666-666666666666", 2, "manual_step", { text: "Approved the copy", who: { by: "other", name: "Editor" }, outcome: { how: "changed", detail: "Shorter intro" } }, null);
    const text = toMarkdown(portable([team, manual]));
    expect(text).toContain("- When it finishes: The lead merges the work · One pull request");
    expect(text).toContain("- Who did it: Editor");
    expect(text).toContain("- What came of it: Needed changes · Shorter intro");
  });
});

describe("comparing", () => {
  const lines = (a: NodeTree[], b: NodeTree[]) => serialiseChangeSet(changeSet(record(a), record(b, "rebuild"))).map((line) => line.text);

  it("a suggestion that changes only a manual step's outcome shows a change", () => {
    const before = node("66666666-6666-4666-8666-666666666666", 1, "manual_step", { text: "Approved", outcome: { how: "as_planned" } }, "Approval");
    const after = node("66666666-6666-4666-8666-666666666666", 1, "manual_step", { text: "Approved", outcome: { how: "changed" } }, "Approval");
    expect(changeSet(record([before]), record([after], "rebuild")).changed).toHaveLength(1);
    expect(lines([before], [after])).toContain("Changed what came of Approval");
  });

  it("on_finish and tests each say which", () => {
    const team = (how: string) => node("55555555-5555-4555-8555-555555555555", 1, "team", { on_finish: { how } }, "Newsletter");
    expect(lines([team("kept")], [team("builder")])).toContain("Changed what happens when Newsletter finishes");
    expect(lines([prompt(), agent(), check()], [prompt(), agent(), check({ tests: P })])).toContain("Changed what Routing check tested");
  });
});

describe("Tests Step 2 follows the renumbering", () => {
  it("names the piece by the number it has now", () => {
    const tree = [prompt(), agent(), check()];
    const steps = buildSteps(tree);
    const tested = testsOf(check().payload);
    expect(testsLabelOfSteps(tested, steps, [])).toBe("Step 2");
    const moved = [{ ...agent(), position: 1 }, { ...prompt(), position: 2 }, check()];
    const again = buildSteps(moved);
    expect(testsLabelOfSteps(tested, again, [])).toBe("Step 1");
  });
});

describe("a rebuild keeps what a check tested", () => {
  it("points tests at the copied piece, and keeps a session's key as it was", async () => {
    const { rewritePayload } = await import("./fork");
    const copied = new Map([[A, "77777777-7777-4777-8777-777777777777"]]);
    expect((rewritePayload({ tests: A, passed: 38, total: 40 } as Json, undefined, copied) as Record<string, unknown>).tests).toBe("77777777-7777-4777-8777-777777777777");
    expect((rewritePayload({ tests: "session:s1" } as Json, undefined, copied) as Record<string, unknown>).tests).toBe("session:s1");
  });
});
