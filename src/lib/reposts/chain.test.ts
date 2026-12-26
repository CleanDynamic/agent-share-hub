// RP-04 Part 3: the reference README's table, a row a test, for a step, a session and a build, and five people deep.

import { describe, expect, it } from "vitest";

import { EARLIER_MAX, cardUnder, ownPieces, requestUnder, storedOf, targetOfOriginal, workUnder, type PressedPost, type WorkTarget } from "./chain";
import { repostLine } from "./line";
import { targetKey, type EarlierWords, type OriginalWork, type RepostCard, type RepostPerson, type RepostTarget } from "./types";

const person = (name: string): RepostPerson => ({ id: name.toLowerCase().split(" ")[0], handle: name.toLowerCase().split(" ")[0], name, avatarUrl: null });
const [TOM, ANA, PRIYA, KIT, LEE, AMARA] = ["Tom Okafor", "Ana Reyes", "Priya Shah", "Kit Wells", "Lee Park", "Amara Bennett"].map(person);

const WORK: Record<"step" | "session" | "build", { target: WorkTarget; original: Extract<OriginalWork, { state: "ok" }> }> = (() => {
  const base = { state: "ok" as const, buildId: "b1", buildSlug: "iht", buildTitle: "Inheritance tax desk calculator", postedAt: null, nodeId: null, sessionKey: null, seenSteps: null, snapshot: null, builder: AMARA };
  return {
    step: { target: { kind: "step", buildId: "b1", nodeId: "n4" }, original: { ...base, of: "step", nodeId: "n4" } },
    session: { target: { kind: "session", buildId: "b1", sessionKey: "s3" }, original: { ...base, of: "session", sessionKey: "s3" } },
    build: { target: { kind: "build", buildId: "b1" }, original: { ...base, of: "build" } },
  };
})();

const wordsOf = (id: string, author: RepostPerson, isRepost = true): Extract<EarlierWords, { state: "ok" }> => ({ state: "ok", id, rootId: id, title: null, kind: null, body: `${author.name} says`, createdAt: "2026-12-24T10:00:00Z", replyCount: 0, isRepost, author });

/** Add words to what is pressed: the post as the next person finds it. */
function say(author: RepostPerson, pressed: { work: Extract<OriginalWork, { state: "ok" }> } | { post: PressedPost }): PressedPost {
  const card = "work" in pressed ? cardUnder(null, pressed.work) : cardUnder(pressed.post, null);
  return { words: wordsOf(`post-${author.id}`, author), card };
}
const names = (card: RepostCard | null) => (card?.earlier ?? []).map((one) => (one.state === "ok" ? one.author.name : one.state));

describe.each(Object.keys(WORK) as (keyof typeof WORK)[])("the feed's table, for a %s", (kind) => {
  const { target, original } = WORK[kind];

  it("Tom plainly reposts it and Ana plainly reposts Tom's: the thing itself, twice", () => {
    // The row under Tom's line acts on the thing, so both press the same target and both are in one line.
    expect(storedOf(target)).toEqual({ original: target, earlier: null });
    const at = "2026-12-24T10:00:00Z";
    expect(repostLine({ people: [{ ...ANA, at }, { ...TOM, at }], count: 2 }, {})?.text).toBe("Ana Reyes and Tom Okafor reposted");
  });

  it("Ana adds words from Tom's plain repost: Ana's words over it, and Tom isn't named", () => {
    const ana = say(ANA, { work: original });
    expect(ana.card).toEqual({ earlier: [], original });
    expect(JSON.stringify(ana)).not.toContain("Tom");
  });

  it("Tom plainly reposts Priya's words: her post is what he reposted, whole", () => {
    const priya = say(PRIYA, { work: original });
    const pressed: RepostTarget = { kind: "post", postId: priya.words.id };
    expect(targetKey(pressed)).toBe("post:post-priya");
    expect(priya.card?.original).toEqual(original);
  });

  it("Ana adds words to Priya's: Ana, then Priya, then the original", () => {
    const priya = say(PRIYA, { work: original });
    expect(storedOf({ kind: "post", postId: priya.words.id }, priya)).toEqual({ original: target, earlier: "post-priya" });
    const ana = say(ANA, { post: priya });
    expect(names(ana.card)).toEqual(["Priya Shah"]);
    expect(ana.card?.original).toEqual(original);
  });

  it("Kit adds words to Ana's: Kit, then Ana, one earlier post, then the original", () => {
    const ana = say(ANA, { post: say(PRIYA, { work: original }) });
    expect(storedOf({ kind: "post", postId: ana.words.id }, ana)).toEqual({ original: target, earlier: "post-ana" });
    const kit = say(KIT, { post: ana });
    expect(names(kit.card)).toEqual(["Ana Reyes", "Priya Shah"]);
    expect(kit.card?.original).toEqual(original);
  });

  it("five people deep there is still one original, and the nearest words are first", () => {
    let post = say(PRIYA, { work: original });
    for (const next of [TOM, ANA, LEE, KIT]) post = say(next, { post });
    expect(names(post.card)).toEqual(["Lee Park", "Ana Reyes", "Tom Okafor", "Priya Shah"]);
    expect(targetOfOriginal(post.card?.original)).toEqual(target);
    expect(storedOf({ kind: "post", postId: post.words.id }, post)).toEqual({ original: target, earlier: "post-kit" });
  });

  it("offers the work the words are about", () => {
    expect(workUnder(say(ANA, { post: say(PRIYA, { work: original }) }).card)).toEqual(target);
  });
});

describe("a post on its own", () => {
  const maya: PressedPost = { words: { ...wordsOf("post-maya", LEE, false), title: "Which rule comes first?", kind: "ask_for_help" }, card: null };

  it("is the original of a repost of it", () => {
    expect(storedOf({ kind: "post", postId: "post-maya" }, maya)).toEqual({ original: { kind: "post", postId: "post-maya" }, earlier: null });
    const ana = say(ANA, { post: maya });
    expect(ana.card).toEqual({ earlier: [], original: { ...maya.words, of: "post" } });
    expect(workUnder(ana.card)).toBeNull();
  });

  it("stays the original when someone adds words to those words", () => {
    const ana = say(ANA, { post: maya });
    expect(storedOf({ kind: "post", postId: ana.words.id }, ana)).toEqual({ original: { kind: "post", postId: "post-maya" }, earlier: "post-ana" });
    expect(names(say(KIT, { post: ana }).card)).toEqual(["Ana Reyes"]);
  });
});

describe("what isn't there", () => {
  it("words whose original has gone are the original themselves", () => {
    const priya: PressedPost = { words: wordsOf("post-priya", PRIYA), card: { earlier: [], original: { of: "step", state: "step" } } };
    expect(storedOf({ kind: "post", postId: "post-priya" }, priya)).toEqual({ original: { kind: "post", postId: "post-priya" }, earlier: null });
    expect(cardUnder(priya, null)).toEqual({ earlier: [], original: { ...priya.words, of: "post" } });
  });

  it("an earlier post that can't be shown keeps its place", () => {
    const ana: PressedPost = { words: wordsOf("post-ana", ANA), card: { earlier: [{ state: "blocked" }], original: WORK.step.original } };
    expect(names(cardUnder(ana, null))).toEqual(["Ana Reyes", "blocked"]);
  });

  it("holds ten earlier posts and no more", () => {
    let post = say(PRIYA, { work: WORK.step.original });
    for (let i = 0; i < 14; i += 1) post = say(KIT, { post });
    expect(post.card?.earlier).toHaveLength(EARLIER_MAX);
    expect(targetOfOriginal(post.card?.original)).toEqual(WORK.step.target);
  });
});

describe("what is under someone's words", () => {
  const asked = (over: Partial<Extract<EarlierWords, { state: "ok" }>> = {}): RepostCard => ({ earlier: [], original: { of: "post", ...wordsOf("ask", person("Maya Chen"), false), kind: "ask_for_help", title: "Which setting?", replyCount: 5, ...over } });

  it("is a request when it asks for something, and replies go there", () => {
    expect(requestUnder(asked())).toEqual({ id: "ask", kind: "ask_for_help", name: "Maya", replyCount: 5 });
    expect(requestUnder(asked({ kind: "request_a_build" }))?.kind).toBe("request_a_build");
  });

  it("is no request when it is a discussion, a reply, work, or gone", () => {
    expect(requestUnder(asked({ kind: "discuss" }))).toBeNull();
    expect(requestUnder(asked({ rootId: "another" }))).toBeNull();
    expect(requestUnder({ earlier: [], original: WORK.step.original })).toBeNull();
    expect(requestUnder({ earlier: [], original: { of: "post", state: "removed" } })).toBeNull();
    expect(requestUnder(null)).toBeNull();
  });

  it("comes before what the writer attached of their own", () => {
    const pieces = [0, 1, 2].map((position) => ({ position }));
    expect(ownPieces(pieces, { earlier: [] })).toEqual([{ position: 1 }, { position: 2 }]);
    expect(ownPieces(pieces, { earlier: [wordsOf("p", PRIYA)] })).toEqual([{ position: 2 }]);
  });
});
