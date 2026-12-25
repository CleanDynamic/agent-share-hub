// RP-02 Part 6: the data layer. What is sent, what is never sent, one check before anything is written, a step's copy asked for once, and
// "not live" from every reader while the migrations are absent.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
const invoke = vi.hoisted(() => vi.fn());
const header = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc, functions: { invoke }, auth: { getSession: async () => ({ data: { session: { user: { id: "kit" } } } }), getUser: async () => ({ data: { user: { id: "kit" } } }) } } }));
vi.mock("@/lib/social/types", async (original) => ({ ...(await original<object>()), currentUserId: async () => signedIn }));
vi.mock("@/lib/build/builds", () => ({ getBuildHeader: header }));
vi.mock("@/lib/build/nodes", () => ({ getNodeTree: async () => [{ id: "n1", type: "prompt", title: "My step", note: null, position: 1, parent_id: null, payload: { prompt: "Mine", run_cost: { amount: 1 } }, children: [] }] }));

import { REPOST_COPY } from "./copy";
import { forgetReposts, repostsKnown, repostsLive } from "./live";
import { CARDS_MAX, readRepostCards, repostState, STATE_MAX } from "./reads";
import { targetKey, type RepostTarget } from "./types";
import { addToThread, createRepost, deleteOwnPost, removeMyWork, toggleRepost } from "./writes";

let signedIn: string | null = "kit";
const BUILD: RepostTarget = { kind: "build", buildId: "b1" };
const STEP: RepostTarget = { kind: "step", buildId: "b1", nodeId: "s1" };
const ok = (data: unknown) => ({ data, error: null, status: 200 });
const no = (code: string, message = "", details?: string) => ({ data: null, error: { code, message, details }, status: 400 });
const callsOf = (name: string) => rpc.mock.calls.filter(([fn]) => fn === name).map(([, args]) => args);

beforeEach(() => {
  signedIn = "kit";
  rpc.mockReset().mockResolvedValue(ok("p1"));
  invoke.mockReset().mockResolvedValue({ data: { ok: true }, error: null });
  header.mockReset().mockResolvedValue(null);
});
afterEach(() => forgetReposts());

describe("targetKey", () => {
  it("names each thing as the database does", () => {
    expect([BUILD, STEP, { kind: "session", buildId: "b1", sessionKey: "s:1" } as const, { kind: "post", postId: "p1" } as const].map(targetKey)).toEqual(["build:b1", "step:s1", "session:b1:s:1", "post:p1"]);
  });
});

describe("while the migrations are absent", () => {
  const readers: [string, () => Promise<unknown>][] = [
    ["repostState", () => repostState([BUILD])],
    ["readRepostCards", () => readRepostCards(["p1"])],
  ];
  it.each(readers)("%s answers not live, remembers it, and asks no more", async (_name, read) => {
    rpc.mockResolvedValue(no("PGRST202"));
    expect(await read()).toBeNull();
    expect([repostsKnown(), repostsLive()]).toEqual([false, false]);
    for (const [, again] of readers) expect(await again()).toBeNull();
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("a read that fails some other way is a failure, and settles nothing", async () => {
    rpc.mockResolvedValue(no("57014"));
    await expect(repostState([BUILD])).rejects.toThrow("repostState failed (57014)");
    expect(repostsKnown()).toBeNull();
  });
});

describe("repostState", () => {
  it("answers for everything asked about, in one read, and turns the site on", async () => {
    rpc.mockResolvedValue(ok([{ target_key: "build:b1", reposted: true, repost_count: 7 }]));
    expect(await repostState([BUILD, STEP, BUILD])).toEqual(new Map([["build:b1", { on: true, count: 7 }], ["step:s1", { on: false, count: 0 }]]));
    expect(rpc.mock.calls).toEqual([["get_repost_state", { p_keys: ["build:b1", "step:s1"] }]]);
    expect(repostsLive()).toBe(true);
  });

  it("asks nothing for nothing", async () => {
    expect(await repostState([])).toEqual(new Map());
    expect(rpc).not.toHaveBeenCalled();
  });

  it("asks in turns when the list is longer than one read takes", async () => {
    rpc.mockResolvedValue(ok([]));
    await repostState(Array.from({ length: STATE_MAX + 1 }, (_, i) => ({ kind: "post", postId: `p${i}` }) as const));
    await readRepostCards(Array.from({ length: CARDS_MAX + 1 }, (_, i) => `p${i}`));
    expect(callsOf("get_repost_state").map((args) => args.p_keys.length)).toEqual([STATE_MAX, 1]);
    expect(callsOf("get_repost_cards").map((args) => args.p_ids.length)).toEqual([CARDS_MAX, 1]);
  });
});

describe("readRepostCards", () => {
  const person = { id: "u", username: "maya", display_name: "Maya", avatar_url: null };
  it("gives the earlier words nearest first, and the original", async () => {
    rpc.mockResolvedValue(ok([{ post_id: "p3", earlier: [{ state: "ok", id: "p2", root_id: "p2", body: "Ana's", created_at: "t", author: person }, { state: "removed" }], original: { of: "step", state: "ok", build_id: "b1", build_slug: "tax", node_id: "s1", snapshot: { title: "Step" }, author: person } }]));
    const card = (await readRepostCards(["p3"]))?.get("p3");
    expect(card?.earlier.map((words) => (words.state === "ok" ? words.body : words.state))).toEqual(["Ana's", "removed"]);
    expect(card?.original).toMatchObject({ of: "step", state: "ok", buildSlug: "tax", snapshot: { title: "Step" }, builder: { handle: "maya" } });
  });

  it("keeps a reposted request's own kind", async () => {
    rpc.mockResolvedValue(ok([{ post_id: "p3", earlier: [], original: { of: "post", state: "ok", id: "p0", title: "Help", kind: "ask_for_help", body: "", author: person } }]));
    expect((await readRepostCards(["p3"]))?.get("p3")?.original).toMatchObject({ of: "post", kind: "ask_for_help", title: "Help" });
  });

  it("says why, and only why, when something can't be shown", async () => {
    rpc.mockResolvedValue(ok([{ post_id: "p3", earlier: [{ state: "blocked" }, { state: "unavailable" }], original: { of: "build", state: "build" } }]));
    expect((await readRepostCards(["p3"]))?.get("p3")).toEqual({ earlier: [{ state: "blocked" }, { state: "unavailable" }], original: { of: "build", state: "build" } });
  });
});

describe("toggleRepost", () => {
  it("says which way, so sending it twice does it once", async () => {
    rpc.mockResolvedValue(ok(true));
    expect(await toggleRepost(STEP, true)).toBe(true);
    expect(rpc).toHaveBeenCalledWith("toggle_repost", { _kind: "step", _build: "b1", _session: null, _node: "s1", _post: null, _on: true });
  });

  it("says the database's own refusal, and fixed words for any other", async () => {
    rpc.mockResolvedValue(no("P0001", "That work is not posted, so it can't be reposted."));
    await expect(toggleRepost(BUILD, true)).rejects.toThrow("That work is not posted, so it can't be reposted.");
    rpc.mockResolvedValue(no("42501", "row level security"));
    await expect(toggleRepost(BUILD, true)).rejects.toThrow(REPOST_COPY.refused);
  });
});

describe("createRepost", () => {
  const thread = { clientId: "c1", target: STEP, posts: [{ body: "First" }, { body: "Second", mentionIds: ["u1", "u1"] }] };

  it("checks the whole thread once, before anything is written", async () => {
    header.mockResolvedValue({ id: "d1", title: "Mine", slug: "mine", status: "draft", creator_id: "kit" });
    await createRepost({ ...thread, posts: [{ body: "First" }, { body: "Second", attachments: [{ kind: "step", buildId: "d1", nodeId: "n1" }] }] });
    expect(invoke.mock.calls.map(([fn]) => fn)).toEqual(["check-post"]);
    const { body } = invoke.mock.calls[0][1];
    expect(body.text).toBe("First\n\nSecond");
    expect(body.attachments).toHaveLength(1);
    expect(JSON.stringify(body.attachments)).toContain("Mine");
    expect(invoke.mock.invocationCallOrder[0]).toBeLessThan(rpc.mock.invocationCallOrder[0]);
  });

  it("writes nothing when a key is found", async () => {
    invoke.mockResolvedValue({ data: { ok: false, found: [{ message: "An API key in your post" }] }, error: null });
    await expect(createRepost(thread)).rejects.toThrow("An API key in your post.");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("sends what was pressed and what was written, and never a copy of the work", async () => {
    await createRepost({ ...thread, target: { kind: "session", buildId: "b1", sessionKey: "s1" }, seenSteps: 3 });
    expect(callsOf("create_repost")).toEqual([{ p: { client_id: "c1", target: { kind: "session", build_id: "b1", session_key: "s1", node_id: null, post_id: null }, seen_steps: 3, posts: [{ body: "First", mention_ids: [], attachments: [] }, { body: "Second", mention_ids: ["u1"], attachments: [] }] } }]);
  });

  it("marks your own work as yours, a draft's as its copy without its evidence", async () => {
    header.mockResolvedValue({ id: "d1", title: "Mine", slug: "mine", status: "draft", creator_id: "kit" });
    await createRepost({ ...thread, posts: [{ body: "", attachments: [{ kind: "step", buildId: "d1", nodeId: "n1" }] }] });
    const [piece] = callsOf("create_repost")[0].p.posts[0].attachments;
    expect(piece).toMatchObject({ kind: "step", role: "own", build_id: "d1", snapshot: { title: "My step", payload: { prompt: "Mine" } } });
    expect(JSON.stringify(piece)).not.toContain("run_cost");
  });

  it("asks for a step's copy when the database has none, and sends the same request once more", async () => {
    rpc.mockResolvedValueOnce(no("BGCPY", "That step has no copy yet.", "s1")).mockResolvedValueOnce(ok("p9"));
    expect(await createRepost(thread)).toBe("p9");
    expect(invoke.mock.calls.map(([fn, options]) => [fn, options.body.step ?? null])).toEqual([["check-post", null], ["copy-step", "s1"]]);
    const [first, second] = callsOf("create_repost");
    expect(second).toEqual(first);
  });

  it("gives up after one, with words that say to try again", async () => {
    rpc.mockResolvedValue(no("BGCPY", "", "s1"));
    await expect(createRepost(thread)).rejects.toThrow(REPOST_COPY.noCopy);
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it("says why a step can't be copied, in the function's fixed words only", async () => {
    rpc.mockResolvedValue(no("BGCPY", "", "s1"));
    const answered = (status: number, error: string) => invoke.mockResolvedValueOnce({ data: { ok: true }, error: null }).mockResolvedValueOnce({ data: null, error: { context: new Response(JSON.stringify({ error }), { status }) } });
    answered(413, "That step is too long to repost.");
    await expect(createRepost(thread)).rejects.toThrow("That step is too long to repost.");
    answered(500, "something internal");
    await expect(createRepost(thread)).rejects.toThrow(REPOST_COPY.noCopy);
  });

  it("refuses more work than one check reads", async () => {
    const pieces = Array.from({ length: 11 }, () => ({ kind: "build", buildId: "b2" }) as const);
    await expect(createRepost({ ...thread, posts: [{ body: "a", attachments: pieces }, { body: "b", attachments: pieces }] })).rejects.toThrow(REPOST_COPY.tooMuchWork);
    expect(invoke).not.toHaveBeenCalled();
  });
});

describe("the rest of a thread", () => {
  it("adds one post after its own check", async () => {
    await addToThread("p1", { body: "Third", clientId: "c3" });
    expect(invoke.mock.calls[0][1].body.text).toBe("Third");
    expect(callsOf("add_to_thread")).toEqual([{ _first: "p1", p: { client_id: "c3", body: "Third", mention_ids: [], attachments: [] } }]);
  });

  it("says whether a deleted post's place was kept", async () => {
    rpc.mockResolvedValueOnce(ok("kept")).mockResolvedValueOnce(ok("deleted"));
    expect([await deleteOwnPost("p1"), await deleteOwnPost("p2")]).toEqual(["kept", "deleted"]);
  });

  it("takes your own work out by its place", async () => {
    rpc.mockResolvedValue(ok(null));
    await removeMyWork("p1", 2);
    expect(rpc).toHaveBeenCalledWith("remove_my_work", { _post: "p1", _position: 2 });
  });
});

it("signed out, nothing is sent", async () => {
  signedIn = null;
  for (const act of [() => toggleRepost(BUILD, true), () => createRepost({ clientId: "c", target: BUILD, posts: [{ body: "x" }] }), () => addToThread("p1", { body: "x", clientId: "c" }), () => deleteOwnPost("p1"), () => removeMyWork("p1", 0)]) await expect(act()).rejects.toThrow(/sign in/i);
  expect(rpc).not.toHaveBeenCalled();
  expect(invoke).not.toHaveBeenCalled();
});
