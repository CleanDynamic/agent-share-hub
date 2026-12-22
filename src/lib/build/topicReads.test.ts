// CN-08 H27: what a topic page reads: enough builds or not, how many steps, and each post once.

import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ calls: [] as { table: string; steps: [string, unknown[]][] }[], next: [] as unknown[] }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const call = { table, steps: [] as [string, unknown[]][] };
      const answer = db.next.shift() ?? { data: [], error: null, count: 0 };
      db.calls.push(call);
      const chain: object = new Proxy({}, { get: (_t, name: string) => (name === "then" ? (done: (value: unknown) => unknown) => Promise.resolve(answer).then(done) : (...args: unknown[]) => (call.steps.push([name, args]), chain)) });
      return chain;
    },
  },
}));

import { listTopicPostIds, readTopicScope } from "./topicReads";

const FACTS = ["built:web-app", "model:opus-5-5"];

beforeEach(() => {
  db.calls.length = 0;
  db.next.length = 0;
});

it("counts posted builds that hold every fact, and their steps", async () => {
  db.next.push({ data: [{ id: "a", slug: "a", title: "A", step_count: 4 }, { id: "b", slug: "b", title: null, step_count: 7 }], error: null, count: 2 });
  expect(await readTopicScope(FACTS)).toEqual({ builds: 2, newest: [{ id: "a", slug: "a", title: "A" }, { id: "b", slug: "b", title: "" }], steps: 11 });
  expect(db.calls[0].steps.filter(([name]) => name === "or")).toHaveLength(2);
  expect(db.calls[0].steps).toContainEqual(["in", ["status", ["published", "gallery"]]]);
});

it("says no number of steps it can't say in full", async () => {
  db.next.push({ data: [{ id: "a", slug: "a", title: "A", step_count: 4 }], error: null, count: 900 });
  expect((await readTopicScope(FACTS)).steps).toBeNull();
  db.next.push({ data: null, error: { code: "42703", message: "column builds.step_count does not exist" }, count: null }, { data: [{ id: "a", slug: "a", title: "A" }], error: null, count: 1 });
  expect(await readTopicScope(FACTS)).toMatchObject({ builds: 1, steps: null });
});

it("finds each post once, by its topic, and none that is hidden", async () => {
  db.next.push(
    { data: [{ post: { root_id: "t1", root: { hidden_by: null } } }, { post: { root_id: "t2", root: { hidden_by: "mod" } } }], error: null },
    { data: [{ root_id: "t1", root: { hidden_by: null } }, { root_id: "t3", root: { hidden_by: null } }], error: null },
  );
  expect(await listTopicPostIds(FACTS)).toEqual(["t1", "t3"]);
  expect(db.calls[1].steps.filter(([name]) => name === "or").map(([, args]) => args[1])).toEqual([{ referencedTable: "build" }, { referencedTable: "build" }]);
});

it("still finds the attached builds' posts before posts can be about a build", async () => {
  db.next.push({ data: [{ post: { root_id: "t1", root: { hidden_by: null } } }], error: null }, { data: null, error: { code: "PGRST200" } });
  expect(await listTopicPostIds(FACTS)).toEqual(["t1"]);
});
