// CS-16: a code step attached to a post is read whole, as the build page reads it: its lines are the card's words, and the copy the
// tile draws before the live read keeps `payload.source`.

import { describe, expect, it } from "vitest";

import type { CardNode, CardWork } from "@/lib/openbuilds/cardWork";

import { cardAttachment } from "./postCardModel";

const code: CardNode = { id: "n2", build_id: "b1", parent_id: null, type: "code", title: "Rubric", position: 1, is_gap: false, tested: null, setup: null, step: null, text: null, session: "k1", payload: { source: "score = 0", language: "python", session: "k1" } };
const work: CardWork = {
  builds: new Map([["b1", { id: "b1", slug: "resume-screener", title: "Resume screener", made_with: null, status: "published", published_at: null, madeWith: null, builderId: "me", builder: "kit" }]]) as CardWork["builds"],
  nodes: new Map([["b1", [code]]]),
};
const post = { id: "p1", stillOpen: false, aboutNodeId: null };
const attachment = { position: 0, kind: "step" as const, buildId: "b1", nodeId: "n2", partKey: null, sessionKey: null, mediaPath: null, mediaKind: null, snapshot: null };

describe("a code step attached to a post", () => {
  it("is read whole: its lines are the card's words, and the drawn copy keeps the payload", () => {
    const drawn = cardAttachment(post, attachment, work, new Map());
    expect(drawn?.kind).toBe("step");
    if (drawn?.kind !== "step") return;
    expect(drawn.text).toBe("score = 0");
    expect(drawn.piece.raw).toEqual({ type: "code", title: "Rubric", payload: { source: "score = 0", language: "python", session: "k1" } });
    expect(drawn.piece.slug).toBe("resume-screener");
  });
});

describe("an attachment edited since the post (CN-09 H23)", () => {
  const at = (updated_at: string | undefined, createdAt = "2026-10-10T00:00:00Z") => {
    const drawn = cardAttachment({ ...post, createdAt }, attachment, { ...work, nodes: new Map([["b1", [{ ...code, updated_at }]]]) }, new Map());
    return drawn?.kind === "step" ? drawn.piece.changed : null;
  };

  it("says so when the step's version is newer than the post, and not otherwise", () => {
    expect(at("2026-10-11T00:00:00Z")).toBe(true);
    expect(at("2026-10-09T00:00:00Z")).toBe(false);
    // Before SV-19 there is no version.
    expect(at(undefined)).toBe(false);
  });
});
