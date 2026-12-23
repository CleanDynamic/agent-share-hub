// CM-10: hiding a post or a piece takes it out of Shared work, in the post and in the space, and out of search.

import { afterEach, describe, expect, it, vi } from "vitest";

import type { CardBuildFacts } from "@/lib/openbuilds/cardWork";
import type { Post } from "@/lib/openbuilds/types";

import { NOW, attachment, entry } from "./postModel.fixtures";
import { hiddenWorkKey, sharedWorkOf, spaceWorkOf, type SpaceWorkRead } from "./sharedWork";

const facts = (id: string, title: string): CardBuildFacts => ({ id, slug: id, title, madeWith: "Claude Code", status: "published", published_at: "2026-10-01T00:00:00Z" });
const extras = { work: { builds: new Map([["b1", facts("b1", "The scorer")], ["b2", facts("b2", "Kit's screener")]]), nodes: new Map() }, facts: new Map() };

const post = entry("p1", 200, { parentId: null, attachments: [attachment("build", { buildId: "b1" })], replies: [entry("r1", 100, { attachments: [attachment("build", { buildId: "b2" })] })] });
const other = entry("p2", 50, { parentId: null, attachments: [attachment("build", { buildId: "b2" })] });

describe("hidden work", () => {
  it("a hidden piece leaves Shared work, and the rest stays", () => {
    expect(sharedWorkOf(post, extras, NOW).map((card) => card.title)).toEqual(["The scorer", "Kit's screener"]);
    expect(sharedWorkOf(post, extras, NOW, new Set([hiddenWorkKey("p1", 0)])).map((card) => card.title)).toEqual(["Kit's screener"]);
  });

  const read = (posts: Post[]): SpaceWorkRead => ({ topics: new Map([["p1", { heading: "Which scorer?", replies: 1 }], ["p2", { heading: "Show yours", replies: 0 }]]), posts, extras: { work: extras.work, digests: new Map() } });
  const flat = [post, { ...post.replies[0], rootId: "p1" }, other].map((entry) => ({ ...entry, rootId: entry.rootId }));

  it("a hidden post takes its pieces out of the space's Work", () => {
    expect(spaceWorkOf(read(flat), NOW).map((card) => card.heading)).toEqual(["Kit's screener", "The scorer"]);
    expect(spaceWorkOf(read(flat.map((entry) => (entry.id === "p1" ? { ...entry, hiddenBy: "mod" } : entry))), NOW).map((card) => card.heading)).toEqual(["Kit's screener"]);
  });

  it("the same piece hidden in every place it appears is gone from the space", () => {
    const hiddenEverywhere = new Set([hiddenWorkKey("r1", 0), hiddenWorkKey("p2", 0)]);
    expect(spaceWorkOf(read(flat), NOW, hiddenEverywhere).map((card) => card.heading)).toEqual(["The scorer"]);
  });
});

describe("search", () => {
  afterEach(() => vi.doUnmock("@/integrations/supabase/client"));

  it("never finds a hidden post", async () => {
    const calls: unknown[][] = [];
    const chain: Record<string, unknown> = {};
    for (const method of ["from", "select", "is", "ilike", "order", "limit"]) chain[method] = (...args: unknown[]) => (calls.push([method, ...args]), chain);
    chain.then = (resolve: (value: unknown) => void) => resolve({ data: [], error: null, count: 0 });
    vi.resetModules();
    vi.doMock("@/integrations/supabase/client", () => ({ supabase: chain }));
    const { searchTopics } = await import("@/lib/search/phoneSearch");
    await searchTopics("scorer");
    expect(calls).toContainEqual(["is", "hidden_by", null]);
  });
});
