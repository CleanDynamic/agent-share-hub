// RP-10 Part 5: the builds behind a page of cards, in one request. That it answers as the separate reads do was checked against a real
// PostgREST over RP-02's database (design/audits/rp/rp-10-before.md); here, what is asked, and how the answer is taken apart.
import { beforeEach, describe, expect, it, vi } from "vitest";

const asked: { table: string; calls: [string, unknown[]][] }[] = [];
let answer: { data: unknown; error: unknown };
const getBuildBySlug = vi.fn(async (slug: string) => ({ build: { id: `id-${slug}`, slug } }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const calls: [string, unknown[]][] = [];
      asked.push({ table, calls });
      const query: unknown = new Proxy({}, { get: (_, name: string) => (name === "then" ? (done: (value: unknown) => void) => done(answer) : (...args: unknown[]) => (calls.push([name, args]), query)) });
      return query;
    },
  },
}));
vi.mock("./builds", async (original) => ({ ...(await original<object>()), getBuildBySlug: (slug: string) => getBuildBySlug(slug) }));

import { readBuildTogether, readBuilds } from "./readTogether";

const node = (id: string, position: number | null, parent: string | null = null) => ({ id, parent_id: parent, position, type: "prompt", title: id });
const row = (slug: string) => ({
  id: `id-${slug}`,
  slug,
  title: slug,
  maker: { username: "amara", display_name: "Amara Bennett", avatar_url: null },
  build_nodes: [node("a", 1), node("b", 2, "a"), node("loose", null)],
  build_events: [{ id: "e" }],
  build_media: [{ id: "m" }],
  build_comments: [{ node_id: "a" }, { node_id: "a", deleted_at: "2026-12-24" }, { node_id: null, session_key: "s1" }],
});

beforeEach(() => {
  asked.length = 0;
  getBuildBySlug.mockClear();
  answer = { data: [row("one"), row("two")], error: null };
});

describe("readBuilds", () => {
  it("asks once, and names the key each part hangs from", async () => {
    await readBuilds(["one", "two"]);
    expect(asked.map((one) => one.table)).toEqual(["builds"]);
    const [[, [select]]] = asked[0].calls.filter(([name]) => name === "select");
    for (const key of ["profiles!builds_creator_id_fkey", "build_nodes!build_nodes_build_id_fkey", "build_events!build_events_build_id_fkey", "build_media!build_media_build_id_fkey", "build_comments!build_comments_build_id_fkey"]) expect(select).toContain(key);
    expect(asked[0].calls).toContainEqual(["in", ["slug", ["one", "two"]]]);
    // What its builder hid never crosses the wire.
    expect(asked[0].calls).toContainEqual(["neq", ["build_events.visibility", "hidden"]]);
  });

  it("gives each build as its own page reads it, with its files and its counts", async () => {
    const found = (await readBuilds(["one", "two", "gone"])).get("one")!;
    expect(found.record).toMatchObject({ build: { id: "id-one", title: "one" }, tree: [{ id: "a", children: [{ id: "b" }] }], tray: [{ id: "loose" }], events: [{ id: "e" }], nodeTypes: [], maker: { username: "amara", displayName: "Amara Bennett" } });
    expect(Object.keys(found.record!.build)).not.toContain("build_nodes");
    expect(found.with!.media).toEqual([{ id: "m" }]);
    expect(found.with!.counts).toMatchObject({ node: { a: { comments: 1 } }, session: { s1: { comments: 1 } } });
  });

  it("reads one alone as its page does", async () => {
    expect(await readBuilds(["one"])).toEqual(new Map([["one", { record: { build: { id: "id-one", slug: "one" } } }]]));
    expect(asked).toEqual([]);
  });

  it("asks for each alone where a column isn't there yet, and says any other failure", async () => {
    answer = { data: null, error: { code: "42703" } };
    expect([...(await readBuilds(["one", "two"])).keys()]).toEqual(["one", "two"]);
    expect(getBuildBySlug).toHaveBeenCalledTimes(2);
    answer = { data: null, error: { code: "PGRST201", message: "ambiguous" } };
    await expect(readBuilds(["one", "two"])).rejects.toThrow(/readBuilds/);
  });
});

it("readBuildTogether: null for a build that isn't there, in the same request as one that is", async () => {
  const [one, gone] = await Promise.all([readBuildTogether("one"), readBuildTogether("gone")]);
  expect(one.record?.build.slug).toBe("one");
  expect(gone).toEqual({ record: null });
  expect(asked).toHaveLength(1);
});
