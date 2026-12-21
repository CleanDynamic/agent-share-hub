// CN-03 H8, H15, H26: the count row merged with where the step travelled. Today's row is unchanged where nothing travelled (F5); new
// comments stand in for the comments (F6); posts and rebuilds follow, each a link; on the Map, no rebuilds.

import { describe, expect, it } from "vitest";

import { pieceAddress } from "./addresses";
import { NO_REACH, countRowParts, countRowWords, reachOf, stepPostsOf, unseenByStep, type StepReach } from "./stepReach";
import type { StepRebuild } from "./stepRebuilds";
import { threadKey } from "@/lib/watch/threadReads";
import type { Relation } from "@/lib/relations/relations";

const SLUG = "bakery-homepage";
const rebuild = (handle: string): StepRebuild => ({ buildId: `b-${handle}`, slug: `bakery-${handle}`, title: "Bakery", handle, at: "2026-12-02T10:00:00Z", nodeId: `${handle}:n1`, number: "4", snapshot: { kind: "step", payload: {} } as never, marked: [], change: "Opus 5.5" });
const reach = (over: Partial<StepReach> = {}): StepReach => ({ ...NO_REACH, ...over });
const words = (input: Parameters<typeof countRowParts>[0]) => countRowWords(countRowParts(input));

describe("countRowParts", () => {
  it("is today's row where nothing travelled", () => {
    expect(words({ count: { comments: 3, suggestions: 1 }, used: false, reach: NO_REACH, onMap: false })).toBe("3 comments · 1 suggestion");
    expect(words({ count: { comments: 3, suggestions: 1 }, used: true, reach: NO_REACH, onMap: false })).toBe("3 comments · 1 suggestion · Used");
    expect(words({ count: null, used: true, reach: NO_REACH, onMap: false })).toBe("1 suggestion used");
  });

  it("draws no row when everything is 0", () => {
    expect(countRowParts({ count: { comments: 0, suggestions: 0 }, used: false, reach: NO_REACH, onMap: false })).toEqual([]);
    expect(countRowWords([])).toBeNull();
  });

  it("puts new comments in place of the comments, then posts, then rebuilds", () => {
    const parts = countRowParts({
      count: { comments: 5, suggestions: 1 },
      used: false,
      reach: reach({ unseen: [{ id: "c1", at: "2026-12-01" }, { id: "c2", at: "2026-12-02" }], posts: ["/openbuilds/topics/t2", "/openbuilds/topics/t1"], rebuilds: [rebuild("rhys"), rebuild("ana"), rebuild("lee")] }),
      onMap: false,
    });
    expect(countRowWords(parts)).toBe("2 new comments · 1 suggestion · 2 posts · 3 rebuilds");
    expect(parts.find((part) => part.key === "newComments")).toMatchObject({ commentId: "c1" });
    expect(parts.find((part) => part.key === "posts")).toMatchObject({ to: "/openbuilds/topics/t2" });
  });

  it("leaves out a part at 0", () => {
    expect(words({ count: null, used: false, reach: reach({ posts: ["/openbuilds/topics/t1"] }), onMap: false })).toBe("1 post");
    expect(words({ count: null, used: false, reach: reach({ rebuilds: [rebuild("rhys")] }), onMap: false })).toBe("1 rebuild");
  });

  it("says only new comments and posts on the Map", () => {
    const all = reach({ unseen: [{ id: "c1", at: "2026-12-01" }], posts: ["/openbuilds/topics/t1"], rebuilds: [rebuild("rhys")] });
    expect(words({ count: null, used: false, reach: all, onMap: true })).toBe("1 new comment · 1 post");
    expect(words({ count: null, used: false, reach: reach({ rebuilds: [rebuild("rhys")] }), onMap: true })).toBeNull();
  });
});

describe("unseenByStep", () => {
  const address = pieceAddress(SLUG, { kind: "node", id: "n1" }) ?? "";
  const comments = [
    { id: "c-old", nodeId: "n1", at: "2026-12-01T09:00:00Z", authorId: "kofi" },
    { id: "c-mine", nodeId: "n1", at: "2026-12-03T09:00:00Z", authorId: "me" },
    { id: "c-new", nodeId: "n1", at: "2026-12-04T09:00:00Z", authorId: "kofi" },
    { id: "c-first", nodeId: "n1", at: "2026-12-03T10:00:00Z", authorId: "ana" },
    { id: "c-other", nodeId: "n2", at: "2026-12-04T09:00:00Z", authorId: "ana" },
  ];

  it("counts the comments after the read point that are not the reader's own, oldest first", () => {
    const out = unseenByStep(comments, new Map([[threadKey(address), "2026-12-02T00:00:00Z"]]), SLUG, "me");
    expect(out.get("n1")?.map((row) => row.id)).toEqual(["c-first", "c-new"]);
    expect(out.get("n2")?.map((row) => row.id)).toEqual(["c-other"]);
  });

  it("counts every comment of a thread with no read point", () => {
    expect(unseenByStep(comments, new Map(), SLUG, "me").get("n1")).toHaveLength(3);
  });
});

describe("stepPostsOf", () => {
  const relation = (over: Partial<Relation>): Relation => ({ kind: "discussed_in", from: `/b2/${SLUG}#node-n1`, to: "/openbuilds/topics/t1", at: null, by: null, direction: "out", other: "/openbuilds/topics/t1", ...over });

  it("reads each step's discussed_in and answers links to posts, each post once", () => {
    const out = stepPostsOf(
      [
        relation({ other: "/openbuilds/topics/t2" }),
        relation({ kind: "answers", other: "/openbuilds/topics/t1#reply-r1" }),
        relation({}),
        relation({ kind: "rebuilt_from" as never, other: "/openbuilds/topics/t3" }),
        relation({ direction: "in", other: "/openbuilds/topics/t4" }),
        relation({ from: `/b2/${SLUG}#node-n2`, other: "/b2/other" }),
      ],
      SLUG,
    );
    expect(out.get("n1")).toEqual(["/openbuilds/topics/t2", "/openbuilds/topics/t1"]);
    expect(out.has("n2")).toBe(false);
  });
});

describe("reachOf", () => {
  it("gathers the group's unseen comments and posts, and the step's own rebuilds", () => {
    const out = reachOf(["n1", "n1-out"], {
      unseen: new Map([["n1", [{ id: "a", at: "2026-12-03" }]], ["n1-out", [{ id: "b", at: "2026-12-01" }]]]),
      posts: new Map([["n1", ["/openbuilds/topics/t1"]], ["n1-out", ["/openbuilds/topics/t1", "/openbuilds/topics/t2"]]]),
      rebuilds: new Map([["n1", [rebuild("rhys")]], ["n1-out", [rebuild("ana")]]]),
    });
    expect(out.unseen.map((row) => row.id)).toEqual(["b", "a"]);
    expect(out.posts).toEqual(["/openbuilds/topics/t1", "/openbuilds/topics/t2"]);
    expect(out.rebuilds.map((row) => row.handle)).toEqual(["rhys"]);
  });
});
