// CM-09: following a post. The reads say "off" (never fail) while supabase/migrations/20261218120000_cm09_follow.sql is not applied,
// and Waiting for a first reply is worked out the same way the read does.

import { beforeEach, describe, expect, it, vi } from "vitest";

let answer: (table: string) => { data?: unknown; error?: unknown } = () => ({ data: [], error: null });
const asked: string[] = [];

function builder(table: string) {
  const self: Record<string, unknown> = {};
  for (const method of ["select", "in", "not", "is", "neq", "order", "limit", "eq", "update", "insert"]) self[method] = () => self;
  self.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve(answer(table)).then(resolve, reject);
  return self;
}
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => (asked.push(table), builder(table)), auth: { getSession: vi.fn(async () => ({ data: { session: { user: { id: "me" } } } })) } },
}));

import { FOLLOW_DEFAULTS, forgetPostFollows, listYourThreads, markPostRead, postFollowsLive, readPostFollow, waitingOf, type WaitingPost } from "./follows";

beforeEach(() => {
  forgetPostFollows();
  asked.length = 0;
  answer = () => ({ data: [], error: null });
});

describe("before the migration", () => {
  for (const code of ["42P01", "PGRST205"]) {
    it(`a missing table (${code}) is off, remembered and never a failure`, async () => {
      answer = () => ({ data: null, error: { code, message: "relation does not exist" } });
      await expect(readPostFollow("p1")).resolves.toEqual({ live: false, follow: null });
      expect(postFollowsLive()).toBe(false);
      asked.length = 0;
      await expect(listYourThreads()).resolves.toBeNull();
      await markPostRead("p1");
      expect(asked).toEqual([]);
    });
  }

  it("any other refusal is a failure", async () => {
    answer = () => ({ data: null, error: { code: "42501", message: "permission denied" } });
    await expect(readPostFollow("p1")).rejects.toBeTruthy();
  });
});

describe("after the migration", () => {
  it("reads the reader's row and knows it is live", async () => {
    answer = () => ({ data: [{ post_id: "p1", level: "all", suggestions: false, reason: "started", last_read_at: null, created_at: "2026-12-01T00:00:00Z" }], error: null });
    await expect(readPostFollow("p1")).resolves.toEqual({ live: true, follow: { postId: "p1", level: "all", suggestions: false, reason: "started", lastReadAt: null, createdAt: "2026-12-01T00:00:00Z" } });
    expect(postFollowsLive()).toBe(true);
  });

  it("no row: live, following nothing", async () => {
    await expect(readPostFollow("p1")).resolves.toEqual({ live: true, follow: null });
  });

  it("starting hears everything; replying and mentions hear what is said to you", () => {
    expect(FOLLOW_DEFAULTS).toEqual({ started: "all", replied: "direct", mentioned: "direct", followed: "direct" });
  });
});

const post = (id: string, over: Partial<WaitingPost> = {}): WaitingPost => ({ id, title: id, body: "", kind: "ask_for_help", authorId: "starter", createdAt: "2026-12-10T00:00:00Z", space: null, ...over });

describe("waiting for a first reply", () => {
  it("leaves out Discuss and posts someone else answered, keeps the starter's own replies, oldest first", () => {
    const posts = [
      post("new", { createdAt: "2026-12-12T00:00:00Z" }),
      post("old", { createdAt: "2026-12-01T00:00:00Z" }),
      post("talk", { kind: "discuss" }),
      post("answered"),
    ];
    const replies = [
      { root_id: "new", author_id: "starter" },
      { root_id: "answered", author_id: "helper" },
    ];
    expect(waitingOf(posts, replies, 5).map((p) => p.id)).toEqual(["old", "new"]);
    expect(waitingOf(posts, replies, 1).map((p) => p.id)).toEqual(["old"]);
  });
});
