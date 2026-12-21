// CN-03 H8 and H11: a step's posts, read from the posts about it and the posts that attach it, until the links are applied; and
// Discuss in a space, a Discuss post with the piece attached that will not post without its question.

import { describe, expect, it } from "vitest";

import { discussDraftFor, startDraft } from "@/pages/site/openbuilds/sendPost";

import { stepPostsOf, type PieceRow } from "./connections";
import { KIND_WORDS, missingForPost } from "./kinds";
import type { Post } from "./types";

const post = (id: string, over: Partial<Post> = {}): Post => ({
  id, kind: "discuss", title: "Talk", authorId: "maya", parentId: null, rootId: id, body: "", aboutBuildId: null, aboutNodeId: null, stillOpen: false, answeredAt: null,
  tags: [], pinnedBy: null, pinnedAt: null, hiddenBy: null, hiddenReason: null, likeCount: 0, createdAt: "2026-12-16T10:00:00Z", updatedAt: "2026-12-16T10:00:00Z",
  author: null, attachments: [], spaces: [], replyCount: 0, ...over,
});
const row = (nodeId: string, of: Post, kind = "step"): PieceRow => ({ kind, node_id: nodeId, part_key: null, session_key: null, post: of });

describe("CN-03 · a step's posts", () => {
  it("are the topics about it and the posts that attach it, newest first, each topic once", () => {
    const out = stepPostsOf(
      [post("r1", { rootId: "t1", parentId: "t1", aboutNodeId: "n1", createdAt: "2026-12-10T10:00:00Z" }), post("t3", { aboutNodeId: "n1", createdAt: "2026-12-01T10:00:00Z" })],
      [row("n1", post("t2", { createdAt: "2026-12-12T10:00:00Z" })), row("n1", post("t1", { createdAt: "2026-12-09T10:00:00Z" })), row("n2", post("t4", { hiddenBy: "mod" })), row("n2", post("t5"), "part")],
    );
    expect(out.get("n1")).toEqual(["t2", "t1", "t3"]);
    expect(out.has("n2")).toBe(false);
  });
});

describe("CN-03 · Discuss in a space", () => {
  it("opens a Discuss post with the step attached, in the space given", () => {
    const draft = startDraft(discussDraftFor({ buildId: "b1", piece: { size: "step", nodeId: "n2" }, spaceId: "s1" }));
    expect(draft.kind).toBe("discuss");
    expect(draft.answers).toEqual({});
    expect(draft.spaceIds).toEqual(["s1"]);
    expect(draft.attachments).toEqual([{ key: "step:b1:n2", input: { kind: "step", buildId: "b1", nodeId: "n2" } }]);
  });

  it("does not post without its question", () => {
    const missing = missingForPost({ kind: "discuss", title: "Which model for the hero?", answers: {}, explainTerms: false, workCount: 1 });
    expect(missing).toBe(KIND_WORDS.needAnswer("What would you like to discuss?"));
    expect(missingForPost({ kind: "discuss", title: "Which model for the hero?", answers: { discuss: "Opus or Sonnet?" }, explainTerms: false, workCount: 1 })).toBeNull();
  });
});
