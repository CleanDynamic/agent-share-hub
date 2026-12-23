// CN-08 H28: followed topics' builds in Following: in time order, once each, a person before a topic, and nothing changed without them.

import { beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ steps: [] as [string, unknown[]][], answer: { data: [] as unknown[] | null, error: null as unknown } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const chain: object = new Proxy({}, { get: (_t, name: string) => (name === "then" ? (done: (value: unknown) => unknown) => Promise.resolve(calls.answer).then(done) : (...args: unknown[]) => (calls.steps.push([name, args]), chain)) });
      return chain;
    },
    auth: { getSession: async () => ({ data: { session: { user: { id: "me" } } } }), getUser: async () => ({ data: { user: { id: "me" } } }) },
  },
}));
const report = vi.hoisted(() => vi.fn());
vi.mock("@/lib/errors/report", () => ({ reportError: report }));
const follows = vi.hoisted(() => vi.fn());
vi.mock("@/lib/build/topicFollows", () => ({ readTopicFollows: follows }));
vi.mock("@/lib/settings/blocks", () => ({ listBlockedIds: async () => ["blocked"] }));
const people = vi.hoisted(() => vi.fn());
vi.mock("@/lib/feed/getBuildFeed", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/feed/getBuildFeed")>()), getBuildFeed: people }));

import { topicOf } from "@/lib/build/topics";
import type { BuildFeedPage, FeedItem } from "@/lib/feed/getBuildFeed";
import { getFollowingFeed, mergeFollowing, topicsClause } from "@/lib/feed/followingFeed";

const item = (id: string, at: string, topic?: string) => ({ kind: "build", at, topic, build: { id }, maker: {} }) as unknown as FeedItem;
const page = (items: FeedItem[], nextBefore: string | null = null): BuildFeedPage => ({ items, postItems: [], nextBefore });
const ids = (of: BuildFeedPage) => of.items.map((entry) => entry.build.id);

const row = (id: string, at: string, over: object = {}) => ({ id, slug: id, title: id, creator_id: "c1", parent_build_id: null, status: "published", made_for: [], published_at: at, made_with: ["Claude Code"], models_used: [], facets: [], maker: { username: "kit", display_name: null, avatar_url: null }, cover: null, ...over });

beforeEach(() => {
  calls.steps.length = 0;
  calls.answer = { data: [], error: null };
  report.mockReset();
  follows.mockReset();
  people.mockReset().mockResolvedValue(page([item("a", "2026-10-03T00:00:00Z")]));
});

describe("mergeFollowing", () => {
  it("is newest first, each build once, the person's row kept", () => {
    const merged = mergeFollowing(page([item("a", "2026-10-03T00:00:00Z"), item("b", "2026-10-01T00:00:00Z")]), page([item("c", "2026-10-02T00:00:00Z", "Claude Code"), item("b", "2026-10-01T00:00:00Z", "Claude Code")]));
    expect(ids(merged)).toEqual(["a", "c", "b"]);
    expect(merged.items[2].topic).toBeUndefined();
    expect(merged.nextBefore).toBeNull();
  });

  it("goes no further back than a full list has answered for, so the next page misses nothing", () => {
    const merged = mergeFollowing(page([item("a", "2026-10-09T00:00:00Z"), item("b", "2026-10-05T00:00:00Z")], "2026-10-05T00:00:00Z"), page([item("c", "2026-10-07T00:00:00Z"), item("d", "2026-10-02T00:00:00Z")]));
    expect(ids(merged)).toEqual(["a", "c", "b"]);
    expect(merged.nextBefore).toBe("2026-10-05T00:00:00Z");
  });
});

describe("getFollowingFeed", () => {
  it("adds the topics' builds, named for the topic, leaving out the reader's own and blocked people's", async () => {
    follows.mockResolvedValue(["claude-code", "no-longer-a-topic"]);
    calls.answer = { data: [row("t", "2026-10-04T00:00:00Z")], error: null };
    const feed = await getFollowingFeed({ before: "2026-10-05T00:00:00Z" });
    expect(ids(feed)).toEqual(["t", "a"]);
    expect(feed.items[0].topic).toBe("Claude Code");
    expect(calls.steps).toContainEqual(["neq", ["creator_id", "me"]]);
    expect(calls.steps).toContainEqual(["not", ["creator_id", "in", "(blocked)"]]);
    expect(calls.steps).toContainEqual(["lt", ["published_at", "2026-10-05T00:00:00Z"]]);
    expect(calls.steps).toContainEqual(["eq", ["rebuild_light", false]]);
  });

  it("is the people's feed and asks nothing more with no topic followed, or before the migration", async () => {
    for (const none of [[], null]) {
      follows.mockResolvedValue(none);
      expect(ids(await getFollowingFeed())).toEqual(["a"]);
    }
    expect(calls.steps).toEqual([]);
  });

  it("keeps the people's feed when the topics can't be read, and reports it", async () => {
    follows.mockRejectedValue(new Error("readTopicFollows: code 500"));
    expect(ids(await getFollowingFeed())).toEqual(["a"]);
    expect(report).toHaveBeenCalledTimes(1);
  });

  it("asks for any topic, each with all its facts", () => {
    expect(topicsClause([topicOf("web-app")!, topicOf("claude-code-with-vercel")!])).toMatch(/^and\(or\(facets\.ov\.\{"built:web-app"\}\)\),and\(or\(facets\.ov.*\),or\(facets\.ov.*\)\)$/);
  });
});
