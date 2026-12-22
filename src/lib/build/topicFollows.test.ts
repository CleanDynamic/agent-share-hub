// CN-08 H28: following a topic, before and after its migration.

import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ steps: [] as [string, unknown[]][], answer: { data: [] as unknown, error: null as unknown }, me: "me" as string | null }));
vi.mock("@/lib/social/types", () => ({
  currentUserId: async () => db.me,
  db: {
    from: (table: string) => {
      db.steps.push(["from", [table]]);
      const chain: object = new Proxy({}, { get: (_t, name: string) => (name === "then" ? (done: (value: unknown) => unknown) => Promise.resolve(db.answer).then(done) : (...args: unknown[]) => (db.steps.push([name, args]), chain)) });
      return chain;
    },
  },
}));

import { forgetTopicFollows, readTopicFollows, setTopicFollow } from "./topicFollows";

beforeEach(() => {
  db.steps.length = 0;
  db.answer = { data: [], error: null };
  db.me = "me";
  forgetTopicFollows();
});

it("reads the reader's own", async () => {
  db.answer = { data: [{ slug: "claude-code" }], error: null };
  expect(await readTopicFollows()).toEqual(["claude-code"]);
  expect(db.steps).toContainEqual(["eq", ["user_id", "me"]]);
});

it("answers null while the table is missing, and asks once", async () => {
  db.answer = { data: null, error: { code: "PGRST205" } };
  expect(await readTopicFollows()).toBeNull();
  expect(await readTopicFollows()).toBeNull();
  expect(db.steps.filter(([name]) => name === "from")).toHaveLength(1);
});

it("tells a signed-out reader the table is there, which they may not read", async () => {
  db.me = null;
  db.answer = { data: null, error: { code: "42501" } };
  expect(await readTopicFollows()).toEqual([]);
});

it("adds once and removes only the reader's own", async () => {
  await setTopicFollow("claude-code", true);
  expect(db.steps).toContainEqual(["upsert", [{ user_id: "me", slug: "claude-code" }, { onConflict: "user_id,slug", ignoreDuplicates: true }]]);
  db.steps.length = 0;
  await setTopicFollow("claude-code", false);
  expect(db.steps.map(([name]) => name)).toEqual(["from", "delete", "eq", "eq"]);
  db.answer = { data: null, error: { code: "42501" } };
  await expect(setTopicFollow("claude-code", true)).rejects.toThrow("setTopicFollow: code 42501");
});
