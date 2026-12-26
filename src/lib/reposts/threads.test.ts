// RP-06: a thread as it is read: its later posts apart from its replies, the replies counted under each, and where each post stands.
import { describe, expect, it } from "vitest";

import { flattenThread } from "@/lib/openbuilds/postPage";
import { threadOf } from "@/lib/openbuilds/posts";
import { toPost, type PostRow } from "@/lib/openbuilds/types";
import { NOW, entry } from "@/pages/site/openbuilds/postModel.fixtures";
import { allReplies, answeringIn, threadItems } from "@/pages/site/openbuilds/postModel";
import { withReply } from "@/pages/site/openbuilds/sendReply";

import { dropDraft, hasSome, keepDraft, newPost, newWritten, postsOf, readDraft } from "./draft";
import { placeIn, standing } from "./threads";

const row = (id: string, ago: number, over: Partial<PostRow> = {}): PostRow =>
  ({ id, author_id: "ana", parent_id: "first", root_id: "first", body: `Words of ${id}`, about_build_id: null, about_node_id: null, still_open: false, tags: [], pinned_by: null, pinned_at: null, hidden_by: null, hidden_reason: null, like_count: 0, created_at: new Date(NOW - ago * 60_000).toISOString(), updated_at: "", author: null, attachments: [], post_spaces: [], ...over }) as PostRow;
const first = row("first", 60, { parent_id: null, is_repost: true });
const later = (n: number, over: Partial<PostRow> = {}) => row(`later${n}`, 60, { thread_position: n, ...over });
const reply = (id: string, ago: number, parentId: string) => row(id, ago, { parent_id: parentId });
const rows = [later(3), later(2), reply("a", 50, "first"), reply("b", 40, "later2"), reply("c", 30, "a"), reply("d", 20, "later3")];
const counts: Record<string, number> = { first: 1, later2: 1, later3: 1, a: 1 };
const below = (id: string) => counts[id] ?? 0;

describe("a thread read by its root", () => {
  const thread = threadOf(first, rows, below);

  it("has its later posts in order, each with its own replies, and none of them among the replies", () => {
    expect(thread.later?.map((one) => [one.id, one.replies.map((under) => under.id)])).toEqual([["later2", ["b"]], ["later3", ["d"]]]);
    expect(thread.replies.map((one) => [one.id, one.replies.map((under) => under.id)])).toEqual([["a", ["c"]]]);
    expect(allReplies(thread).map((one) => one.id).sort()).toEqual(["a", "b", "c", "d"]);
    expect(flattenThread(thread).map((one) => one.id).sort()).toEqual(["a", "b", "c", "d", "first", "later2", "later3"]);
  });

  it("draws one list of replies, oldest first, and says which later post each is to", () => {
    const items = threadItems(thread, { now: NOW, work: { builds: new Map(), nodes: new Map() }, signed: new Map(), liked: new Set(), stepLabels: new Map(), handleOf: () => null, canPin: false, canHide: false }, null);
    expect(items.map((item) => [item.id, item.answering])).toEqual([["a", undefined], ["b", "Replying to post 2"], ["d", "Replying to post 3"]]);
  });

  it("puts a new reply under the later post it is to, and counts it on the first", () => {
    const next = withReply(thread, { ...entry("new", 0), parentId: "later3" });
    expect(next.later?.[1].replies.map((one) => one.id)).toEqual(["d", "new"]);
    expect(next.later?.[1].replyCount).toBe(thread.later![1].replyCount + 1);
    expect(next.replyCount).toBe(thread.replyCount + 1);
  });

  it("is the same for a repost with no later posts", () => {
    const alone = threadOf(first, [reply("a", 50, "first")], below);
    expect(alone.later ?? []).toEqual([]);
    expect(alone.replies.map((one) => one.id)).toEqual(["a"]);
  });
});

describe("where a post stands", () => {
  it("counts the posts that are there: one that was removed has no number, and the rest close up", () => {
    const rows = [later(2, { deleted_at: "2026-12-24T12:00:00Z" }), later(3)];
    const posts = rows.map(toPost);
    expect(standing(posts).map((one) => one.id)).toEqual(["later3"]);
    expect(placeIn(posts, "later3")).toEqual({ n: 2, of: 2 });
    expect(placeIn(posts, "later2")).toBeNull();
    const thread = threadOf(first, [...rows, reply("b", 40, "later2")], below);
    expect(answeringIn(thread).get("b")).toBe("Replying to a post that was removed");
  });
});

describe("a thread being written", () => {
  const step = { kind: "step", buildId: "b1", nodeId: "n4" } as const;
  const piece = { input: { kind: "session", buildId: "d1", sessionKey: "s2" }, name: "Session 2" } as const;

  it("leaves an empty post out, and the first one with something in it carries what is reposted", () => {
    const written = { ...newWritten(step), words: "  ", later: [{ ...newPost(), words: " One \n" }, newPost(), { ...newPost(), own: [piece] }] };
    expect(postsOf(written).map(({ words, own }) => [words, own.length])).toEqual([["One", 0], ["", 1]]);
    expect(hasSome(written)).toBe(true);
    expect(hasSome({ ...newWritten(step), later: [newPost()] })).toBe(false);
  });

  it("is kept with its later posts, and one kept before there were any still opens", () => {
    const written = { ...newWritten(step), words: "One", later: [{ ...newPost(), words: "Two", own: [piece] }] };
    keepDraft("kit", step, written);
    expect(readDraft("kit", step)).toEqual(written);
    const key = window.localStorage.key(0)!;
    const { later: _, ...old } = JSON.parse(window.localStorage.getItem(key)!);
    window.localStorage.setItem(key, JSON.stringify(old));
    expect(readDraft("kit", step)?.later).toEqual([]);
    dropDraft("kit", step);
  });
});
