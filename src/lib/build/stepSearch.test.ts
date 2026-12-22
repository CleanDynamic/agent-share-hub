// CN-08 H32: a step is found by its title and by the files it makes or uses, and numbered as the build is now.

import { beforeEach, describe, expect, it, vi } from "vitest";

const answers = vi.hoisted(() => ({ calls: [] as { table: string; steps: [string, unknown[]][] }[], next: [] as { data: unknown; error: unknown }[] }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const call = { table, steps: [] as [string, unknown[]][] };
      answers.calls.push(call);
      const chain: object = new Proxy({}, {
        get: (_target, name: string) => {
          if (name === "then") {
            const answer = answers.next.shift() ?? { data: [], error: null };
            return (done: (value: unknown) => unknown) => Promise.resolve(answer).then(done);
          }
          return (...args: unknown[]) => (call.steps.push([name, args]), chain);
        },
      });
      return chain;
    },
  },
}));

import type { BuildNode } from "@/lib/build/types";

import { resetReviewColumn } from "./gallery";
import { matchSteps, searchSteps } from "./stepSearch";

const node = (id: string, position: number, extra: Record<string, unknown> = {}): BuildNode =>
  ({ id, build_id: "b1", parent_id: null, position, type: "prompt", title: null, note: null, payload: { text: "Words" }, source_ref: null, event_id: null, is_gap: false, created_at: "2026-12-01T09:00:00.000Z", ...extra }) as unknown as BuildNode;

const build = { id: "b1", slug: "ticket-router", title: "Ticket router" };
const nodes = [
  node("plan", 1, { title: "Plan the ticket router" }),
  node("file", 2, { type: "document", payload: { title: "routing_plan.md", made_by: "plan" } }),
  node("write", 3, { title: "Write the router", payload: { text: "Go", uses: [{ kind: "file", node_id: "file" }] } }),
  node("last", 4, { title: "Deploy" }),
];

beforeEach(() => {
  answers.calls.length = 0;
  answers.next.length = 0;
  resetReviewColumn();
});

describe("matchSteps", () => {
  it("finds the step that makes a file and the step that uses it, each with its number", () => {
    const { named, byFile } = matchSteps(build, nodes, "routing_plan");
    expect(named).toEqual([]);
    expect(byFile).toEqual([
      { id: "plan", title: "Plan the ticket router", line: "Step 1 · Ticket router", href: "/b2/ticket-router#node-plan" },
      { id: "write", title: "Write the router", line: "Step 2 · Ticket router", href: "/b2/ticket-router#node-write" },
    ]);
  });

  it("finds a step by its title, whatever the case, and once", () => {
    const { named, byFile } = matchSteps(build, nodes, "Router");
    expect(named.map((hit) => hit.id)).toEqual(["plan", "write"]);
    expect(byFile).toEqual([]);
  });

  it("gives a file sent with a step as that step", () => {
    const sent = [node("ask", 1, { title: "Ask" }), node("code", 1, { type: "code", parent_id: "ask", payload: { filename: "router.ts", source: "x" } })];
    const { named, byFile } = matchSteps(build, sent, "router.ts");
    expect([...named, ...byFile].map((hit) => hit.id)).toEqual(["ask"]);
  });
});

describe("searchSteps", () => {
  it("asks posted builds only, then reads the builds that matched", async () => {
    answers.next.push({ data: [{ build_id: "b1", build }, { build_id: "b1", build }], error: null }, { data: nodes, error: null });
    const found = await searchSteps("routing_plan.md");
    expect(found.rows.map((hit) => hit.line)).toEqual(["Step 1 · Ticket router", "Step 2 · Ticket router"]);
    expect(answers.calls).toHaveLength(2);
    const first = answers.calls[0].steps;
    expect(first).toContainEqual(["in", ["build.status", ["published", "gallery"]]]);
    expect(first).toContainEqual(["eq", ["build.in_review", false]]);
    expect(first).toContainEqual(["or", ["title.ilike.%routing_plan.md%,payload->>title.ilike.%routing_plan.md%,payload->>filename.ilike.%routing_plan.md%"]]);
    expect(answers.calls[1].steps).toContainEqual(["in", ["build_id", ["b1"]]]);
  });

  it("asks again without the review columns while they are missing", async () => {
    answers.next.push({ data: null, error: { code: "42703", message: "column builds_1.in_review does not exist" } }, { data: [], error: null });
    await expect(searchSteps("router")).resolves.toEqual({ rows: [], total: 0 });
    expect(answers.calls[1].steps.some(([name]) => name === "eq")).toBe(false);
  });

  it("asks nothing more when nothing matched, and never says the search in an error", async () => {
    answers.next.push({ data: [], error: null });
    await searchSteps("nothing");
    expect(answers.calls).toHaveLength(1);
    answers.next.push({ data: null, error: { code: "57014", message: "secret words" } });
    await expect(searchSteps("secret words")).rejects.toThrow(/^searchSteps: code 57014$/);
  });

  it("cannot be widened or broken by what is typed", async () => {
    answers.next.push({ data: [], error: null });
    await searchSteps("a,b)%*\"c");
    expect(answers.calls[0].steps.find(([name]) => name === "or")?.[1][0]).toBe("title.ilike.%a_b____c%,payload->>title.ilike.%a_b____c%,payload->>filename.ilike.%a_b____c%");
  });
});
