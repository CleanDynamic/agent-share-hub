// CN-06: the two reads behind Spaces and a space's Work: bounded, newest first, and only what stands in the space.

import { beforeEach, describe, expect, it, vi } from "vitest";

type Call = [string, string, ...unknown[]];
let calls: Call[] = [];
let answers: { data: unknown; error: unknown }[] = [];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const self: Record<string, unknown> = {};
      for (const method of ["select", "eq", "neq", "in", "is", "not", "order", "limit"]) self[method] = (...args: unknown[]) => (calls.push([table, method, ...args]), self);
      self.then = (resolve: (value: unknown) => unknown) => Promise.resolve(answers.shift() ?? { data: [], error: null }).then(resolve);
      return self;
    },
    auth: { getSession: async () => ({ data: { session: null } }) },
  },
}));

import { listOpenSpaces } from "./spaces";
import { WORK_POSTS, WORK_TOPICS, listSpaceWork } from "./spaceWork";

beforeEach(() => {
  calls = [];
  answers = [];
});

describe("listOpenSpaces", () => {
  it("reads newest first with each space's posts counted, and leaves invite-only spaces out", async () => {
    answers = [{ data: [{ id: "s1", slug: "a", name: "A", description: "For a", creator_id: "u", created_at: "2026-12-01T00:00:00Z", post_spaces: [{ count: 12 }] }, { id: "s2", slug: "b", name: "B", description: "", creator_id: "u", created_at: "2026-11-01T00:00:00Z", post_spaces: [] }], error: null }];
    expect((await listOpenSpaces()).map((space) => [space.slug, space.posts])).toEqual([["a", 12], ["b", 0]]);
    expect(calls).toContainEqual(["spaces", "neq", "who_can_post", "invite"]);
    expect(calls).toContainEqual(["spaces", "order", "created_at", { ascending: false }]);
    expect(calls.some(([, method]) => method === "limit")).toBe(true);
  });
});

describe("listSpaceWork", () => {
  it("reads the space's topics, then only what they and their replies attach", async () => {
    answers = [{ data: [{ id: "p1", root_id: "p1", title: "Keeping layouts", body: "", reply_count: 0 }], error: null }, { data: [], error: null }];
    const read = await listSpaceWork("s1");
    expect(read.topics.get("p1")).toEqual({ heading: "Keeping layouts", replies: 0 });
    expect(calls).toContainEqual(["openbuild_posts", "eq", "post_spaces.space_id", "s1"]);
    expect(calls).toContainEqual(["openbuild_posts", "in", "root_id", ["p1"]]);
    expect(calls).toContainEqual(["openbuild_posts", "neq", "attachments.kind", "media"]);
    expect(calls.filter(([, method]) => method === "is").filter(([, , column]) => column === "hidden_by")).toHaveLength(2);
    expect(calls.filter(([, method]) => method === "limit").map(([, , n]) => n)).toEqual([WORK_TOPICS, WORK_POSTS]);
    expect(String(calls.filter(([, method]) => method === "select")[1][2])).toContain("post_attachments!post_attachments_post_id_fkey!inner(");
  });

  it("asks nothing more of a space with no topics", async () => {
    expect((await listSpaceWork("s1")).posts).toEqual([]);
    expect(calls.filter(([, method]) => method === "select")).toHaveLength(1);
  });
});
