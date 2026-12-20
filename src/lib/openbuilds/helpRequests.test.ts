// CM-04: requests for help, by the piece they attach; what counts as one; the post Ask for help with this piece starts.

import { describe, expect, it } from "vitest";

import { belongsIn, helpDraftFor, startDraft } from "@/pages/site/openbuilds/sendPost";

import { helpKey, helpRequestsOf, helpRequestsOfPost, type PieceRow } from "./connections";
import { ANSWERABLE_KINDS, isHelpRequest } from "./postKind";
import type { Post } from "./types";

const post = (id: string, over: Partial<Post> = {}): Post => ({
  id, kind: "ask_for_help", title: "Stuck", authorId: "maya", parentId: null, rootId: id, body: "", aboutBuildId: null, aboutNodeId: null, stillOpen: false, answeredAt: null,
  tags: [], pinnedBy: null, pinnedAt: null, hiddenBy: null, hiddenReason: null, likeCount: 0, createdAt: "2026-12-16T10:00:00Z", updatedAt: "2026-12-16T10:00:00Z",
  author: null, attachments: [], spaces: [], replyCount: 0, ...over,
});
const row = (kind: string, ids: Partial<Pick<PieceRow, "node_id" | "part_key" | "session_key">>, of: Post): PieceRow => ({ kind, node_id: null, part_key: null, session_key: null, ...ids, post: of });

describe("CM-04 · what a request for help is", () => {
  it("is a root post of the three answerable kinds; Discuss and replies never are", () => {
    expect(ANSWERABLE_KINDS).toEqual(["ask_for_help", "request_a_build", "ask_for_feedback"]);
    expect(isHelpRequest({ kind: "request_a_build" })).toBe(true);
    expect(isHelpRequest({ kind: "discuss", stillOpen: true })).toBe(false);
    expect(isHelpRequest({ kind: "ask_for_help", parentId: "p1" })).toBe(false);
  });
  it("before the kinds are known, a post marked still open is one (as the CM-03 migration maps it)", () => {
    expect(isHelpRequest({ kind: null, stillOpen: true })).toBe(true);
    expect(isHelpRequest({ kind: null, stillOpen: false })).toBe(false);
  });
});

describe("CM-04 · the piece line reads the post's state", () => {
  it("groups request posts by the piece they attach, oldest first, once each, with Answered from the post", () => {
    const first = post("p1", { createdAt: "2026-12-15T10:00:00Z", answeredAt: "2026-12-16T09:00:00Z" });
    const second = post("p2");
    const talk = post("p3", { kind: "discuss" });
    const map = helpRequestsOf([
      row("step", { node_id: "n2" }, second),
      row("step", { node_id: "n2" }, first),
      row("step", { node_id: "n2" }, first),
      row("session", { session_key: "s1" }, second),
      row("part", { part_key: "a" }, talk),
      row("build", {}, second),
    ]);
    expect(map.get(helpKey("step", "n2"))).toEqual([
      { postId: "p1", answered: true, createdAt: "2026-12-15T10:00:00Z" },
      { postId: "p2", answered: false, createdAt: "2026-12-16T10:00:00Z" },
    ]);
    expect(map.get(helpKey("session", "s1"))?.map((one) => one.postId)).toEqual(["p2"]);
    expect(map.has(helpKey("part", "a"))).toBe(false);
  });
  it("a hidden post is not counted", () => {
    expect(helpRequestsOf([row("step", { node_id: "n1" }, post("p1", { hiddenBy: "mod" }))]).size).toBe(0);
  });
  it("on the request's own page, each attached piece names the post, but a suggestion does not", () => {
    const own = post("p1", {
      attachments: [
        { position: 0, kind: "step", buildId: "b1", nodeId: "n2", partKey: null, sessionKey: null, mediaPath: null, mediaKind: null, snapshot: null },
        { position: 1, kind: "step", buildId: "b1", nodeId: "n3", partKey: null, sessionKey: null, mediaPath: null, mediaKind: null, snapshot: { suggestion: true } },
      ],
    });
    const map = helpRequestsOfPost(own, true);
    expect(map.get(helpKey("step", "n2"))).toEqual([{ postId: "p1", answered: true, createdAt: own.createdAt }]);
    expect(map.has(helpKey("step", "n3"))).toBe(false);
    expect(helpRequestsOfPost({ ...own, kind: "discuss" }, false).size).toBe(0);
  });
});

describe("CM-04 · Ask for help with this piece opens Start a post", () => {
  it("with the kind set, the piece attached, its words as the first answer, and the space given", () => {
    const draft = startDraft(helpDraftFor({ buildId: "b1", piece: { size: "step", nodeId: "n2" }, problem: "  The redirect fails  ", spaceId: "s1" }));
    expect(draft.kind).toBe("ask_for_help");
    expect(draft.title).toBe("");
    expect(draft.answers).toEqual({ stuck: "The redirect fails" });
    expect(draft.spaceIds).toEqual(["s1"]);
    expect(draft.attachments).toEqual([{ key: "step:b1:n2", input: { kind: "step", buildId: "b1", nodeId: "n2" } }]);
  });
  it("a session or a part goes by its key; no words and no space leave both empty", () => {
    expect(helpDraftFor({ buildId: "b1", piece: { size: "session", sessionKey: "s2" }, spaceId: null }).attachments[0].input).toEqual({ kind: "session", buildId: "b1", sessionKey: "s2" });
    const part = helpDraftFor({ buildId: "b1", piece: { size: "part", partKey: "a" }, problem: "", spaceId: null });
    expect(part.attachments[0].input).toEqual({ kind: "part", buildId: "b1", partKey: "a" });
    expect(part.answers).toEqual({});
    expect(part.spaceIds).toEqual([]);
  });
});

describe("CM-04 · a new post in the filtered lists", () => {
  const feed = (open: boolean, notAnswered = false) => ["posts", "listPostCards", "feed", "everyone", open, "me", ...(notAnswered ? ["not-answered"] : [])];
  it("Requests for help and Not answered take a request and never a Discuss post", () => {
    expect(belongsIn(feed(true), post("a"))).toBe(true);
    expect(belongsIn(feed(true), post("b", { kind: "discuss" }))).toBe(false);
    expect(belongsIn(feed(false, true), post("c", { kind: "discuss" }))).toBe(false);
    expect(belongsIn(feed(false, true), post("d", { kind: "ask_for_feedback" }))).toBe(true);
    expect(belongsIn(feed(false), post("e", { kind: "discuss" }))).toBe(true);
  });
});

describe("CM-04 · a card's state", () => {
  it("a request says who marked it answered; Discuss has no state", async () => {
    const { toCardData } = await import("@/components/post/postCardModel");
    const context = { work: { builds: new Map(), nodes: new Map() }, signed: new Map(), digests: new Map(), now: Date.parse("2026-12-16T12:00:00Z"), hrefOf: () => "/x" };
    const maya = { id: "maya", handle: "maya", name: "Maya Chen", avatarUrl: null };
    expect(toCardData(post("p1", { author: maya, answeredAt: "2026-12-16T11:00:00Z" }), context as never).state).toEqual({ answered: true, by: "Maya" });
    expect(toCardData(post("p2", { author: maya }), context as never).state).toEqual({ answered: false, by: "Maya" });
    expect(toCardData(post("p3", { kind: "discuss", author: maya }), context as never).state).toBeNull();
  });

  it("MC-14: a card carries the short label only for a post its author labelled", async () => {
    const { toCardData, STATE_COPY } = await import("@/components/post/postCardModel");
    const context = { work: { builds: new Map(), nodes: new Map() }, signed: new Map(), digests: new Map(), now: Date.parse("2026-12-16T12:00:00Z"), hrefOf: () => "/x", labelled: new Set(["p1"]) };
    expect(STATE_COPY.aiLabel).toBe("Mostly written with AI");
    expect(toCardData(post("p1"), context as never).aiLabel).toBe("Mostly written with AI");
    expect(toCardData(post("p2"), context as never).aiLabel).toBeNull();
    expect(toCardData(post("p1"), { ...context, labelled: undefined } as never).aiLabel).toBeNull();
  });
});
