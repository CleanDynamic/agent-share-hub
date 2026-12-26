// RP-02 Part 6: the data layer over the RP-00 sample community, end to end but for the network: press, write, read back. What the database
// itself decides (blocks, private profiles, drafts, the feed) is in supabase/tests/rp02-*.sql.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as sample from "@/dev/fixtures/reposts";

type Rpc = (args: Record<string, unknown>) => unknown;
const at = vi.hoisted(() => ({ rpcs: {} as Record<string, unknown>, reader: "" }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: async (name: string, args: Record<string, unknown>) => {
      try {
        return { data: (at.rpcs[name] as Rpc)(args), error: null, status: 200 };
      } catch (error) {
        return { data: null, error: { code: (error as { code?: string }).code, message: (error as Error).message }, status: 400 };
      }
    },
    functions: { invoke: async () => ({ data: { ok: true }, error: null }) },
  },
}));
vi.mock("@/lib/social/types", async (original) => ({ ...(await original<object>()), currentUserId: async () => at.reader }));
vi.mock("@/lib/build/builds", () => ({ getBuildHeader: async (id: string) => sample.BUILDS.find((build) => build.id === id) ?? null }));
vi.mock("@/lib/build/nodes", async (original) => {
  const nodes = await original<typeof import("@/lib/build/nodes")>();
  return { ...nodes, getNodeTree: async (id: string) => nodes.nestNodes(sample.NODES.filter((node) => node.build_id === id) as never) };
});

import { REPOST_COPY } from "./copy";
import { readRepostCards, repostState } from "./reads";
import { targetKey, type RepostTarget } from "./types";
import { addToThread, createRepost, deleteOwnPost, removeMyWork, toggleRepost } from "./writes";
import { forgetReposts } from "./live";

const { AMARA, ANA, CALCULATOR_ID, DRAFT_STEP, KIT, NODES, POST, PRIYA, SESSION, STEP, TOM } = sample;
let db: ReturnType<typeof sample.repostsDatabase>;
const as = (reader: string, start?: Parameters<typeof sample.repostsDatabase>[0]) => {
  db = sample.repostsDatabase(start, reader);
  at.rpcs = db.rpcs;
  at.reader = reader;
};
const BUILD: RepostTarget = { kind: "build", buildId: CALCULATOR_ID };
const STEP4: RepostTarget = { kind: "step", buildId: CALCULATOR_ID, nodeId: STEP[9] };
const stateOf = async (target: RepostTarget) => (await repostState([target]))?.get(targetKey(target));
const cardOf = async (id: string) => (await readRepostCards([id]))?.get(id);

beforeEach(() => as(KIT.id));
afterEach(() => forgetReposts());

describe("a plain repost", () => {
  it("turns on, adds one, and goes back", async () => {
    expect(await stateOf(BUILD)).toEqual({ on: false, count: 7 });
    await toggleRepost(BUILD, true);
    await toggleRepost(BUILD, true);
    expect(await stateOf(BUILD)).toEqual({ on: true, count: 8 });
    await toggleRepost(BUILD, false);
    expect(await stateOf(BUILD)).toEqual({ on: false, count: 7 });
  });

  it("is refused for a draft, in the database's words", async () => {
    const draft = NODES.find((node) => node.id === DRAFT_STEP.d1n2)!;
    await expect(toggleRepost({ kind: "step", buildId: draft.build_id, nodeId: draft.id }, true)).rejects.toThrow("not posted");
  });
});

describe.each(["step", "session", "build"] as const)("passed on five ways: a %s", (size) => {
  const chain = sample.chain(size);
  beforeEach(() => as(KIT.id, { reposts: chain.reposts, posts: chain.posts, attachments: chain.attachments }));

  it("keeps one original, whatever is stacked above it", async () => {
    const card = await cardOf(chain.ids.kit);
    expect(card?.earlier.map((words) => (words.state === "ok" ? words.author.handle : words.state))).toEqual([ANA.username, PRIYA.username]);
    expect(card?.original).toMatchObject({ of: size, state: "ok", buildId: CALCULATOR_ID, builder: { handle: AMARA.username } });
    expect((card?.original as { snapshot: unknown }).snapshot !== null).toBe(size === "step");
  });

  it("carries it again when someone adds words to the last", async () => {
    as(TOM.id, { reposts: chain.reposts, posts: chain.posts, attachments: chain.attachments });
    const id = await createRepost({ clientId: "c-tom", target: { kind: "post", postId: chain.ids.kit }, posts: [{ body: "Tom's words" }] });
    const [mine, theirs] = [await cardOf(id), await cardOf(chain.ids.kit)];
    expect(mine?.earlier).toHaveLength(3);
    expect(mine?.original).toMatchObject({ of: size, buildId: (theirs?.original as { buildId: string }).buildId });
  });
});

describe("a repost with words", () => {
  it("writes a thread once, with a draft's piece as its copy", async () => {
    const draft = NODES.find((node) => node.id === DRAFT_STEP.d1n2)!;
    const input = { clientId: "c1", target: STEP4, posts: [{ body: sample.WRITING[0].body }, { body: sample.WRITING[1].body, attachments: [{ kind: "step", buildId: draft.build_id, nodeId: draft.id } as const] }] };
    const id = await createRepost(input);
    expect(await createRepost(input)).toBe(id);
    const thread = db.tables.posts.filter((post) => post.root_id === id);
    expect(thread.map((post) => post.thread_position)).toEqual([null, 2]);
    const own = db.tables.attachments.find((row) => row.post_id === thread[1].id);
    expect(own).toMatchObject({ role: "own", snapshot: { title: draft.title } });
    const original = (await cardOf(id))?.original;
    const sampled = sample.ATTACHMENTS.find((row) => row.post_id === POST.thread && row.role === "original");
    expect(original).toMatchObject({ snapshot: sampled!.snapshot });
    expect((await stateOf(STEP4))?.count).toBe(5);
  });

  it("goes whole when nobody replied, and keeps its place when somebody did", async () => {
    const id = await createRepost({ clientId: "c2", target: BUILD, posts: [{ body: "One" }, { body: "Two" }, { body: "Three" }] });
    const added = await addToThread(id, { clientId: "c3", body: "Four" });
    expect(await deleteOwnPost(db.tables.posts.find((post) => post.body === "Two")!.id)).toBe("deleted");
    expect(db.tables.posts.filter((post) => post.root_id === id).map((post) => post.thread_position)).toEqual([null, 2, 3]);
    expect(added).toBe(db.tables.posts.find((post) => post.thread_position === 3 && post.root_id === id)?.id);
    expect(await deleteOwnPost(id)).toBe("deleted");
    as(ANA.id);
    expect(await deleteOwnPost(POST.thread)).toBe("kept");
    expect(db.tables.posts.filter((post) => post.root_id === POST.thread && post.author_id !== ANA.id)).toHaveLength(2);
    expect(await cardOf(POST.thread)).toBeUndefined();
  });

  it("loses the work its builder takes out, and keeps its words", async () => {
    as(AMARA.id);
    await removeMyWork(POST.anaOnSession, 0);
    expect((await cardOf(POST.anaOnSession))?.original).toEqual({ of: "session", state: "builder" });
    expect(db.tables.posts.find((post) => post.id === POST.anaOnSession)?.body).toBe(sample.WORDS.session);
    as(TOM.id);
    await expect(removeMyWork(POST.anaOnSession, 0)).rejects.toThrow(REPOST_COPY.notYours);
  });

  it("answers for a session by its key", async () => {
    expect(await stateOf({ kind: "session", buildId: CALCULATOR_ID, sessionKey: SESSION.engine })).toEqual({ on: false, count: 2 });
  });
});
