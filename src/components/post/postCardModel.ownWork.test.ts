// RP-05 Part 2: a writer's own work on a card and in a reply. A draft's piece is the copy, named by its draft until the draft is posted; posted
// work is live. A card asks for the build of a copy, which answers nobody but its owner until then, and for none of its steps.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { workNamedBy, type CardWork } from "@/lib/openbuilds/cardWork";
import type { Post, PostAttachment } from "@/lib/openbuilds/types";
import type { RepostCard } from "@/lib/reposts/types";

import { cardAttachment, takeOutOf, toCardData } from "./postCardModel";

const NOW = Date.parse("2026-12-26T09:00:00Z");
const NONE = { partKey: null, sessionKey: null, mediaPath: null, mediaKind: null } as const;
const copy = { type: "prompt", title: "Write the payslip engine", number: "2", payload: { text: "One pure function." }, source: { buildId: "d1", buildTitle: "Payroll engine" } };
const session = { title: "The engine", number: 2, prompts: [], nodes: [{ id: "n2", type: "prompt", title: "Write the payslip engine", payload: { text: "One pure function." }, children: [], number: "2" }], source: { buildId: "d1", buildTitle: "Payroll engine" } };

const step: PostAttachment = { ...NONE, position: 1, kind: "step", buildId: "d1", nodeId: "n2", snapshot: copy };
const whole: PostAttachment = { ...NONE, position: 2, kind: "session", buildId: "d1", nodeId: null, sessionKey: "s2", snapshot: session };
const live: PostAttachment = { ...NONE, position: 3, kind: "build", buildId: "b1", nodeId: null, snapshot: null };
const original: PostAttachment = { ...NONE, position: 0, kind: "step", buildId: "b9", nodeId: "n9", snapshot: null };

const build = (id: string, over: object = {}) => ({ id, slug: `slug-${id}`, title: `Build ${id}`, made_with: null, status: "published", published_at: null, madeWith: null, builderId: "kit", builder: "kit", ...over });
const work = (...builds: ReturnType<typeof build>[]): CardWork => ({ builds: new Map(builds.map((one) => [one.id, one])) as unknown as CardWork["builds"], nodes: new Map() });
const post = (attachments: PostAttachment[]): Post => ({
  id: "p1", authorId: "kit", parentId: null, rootId: "p1", title: null, kind: null, body: "Rules table first.", aboutBuildId: null, aboutNodeId: null, stillOpen: false, tags: [], pinnedBy: null, pinnedAt: null, hiddenBy: null, hiddenReason: null,
  likeCount: 0, createdAt: "2026-12-24T14:26:00Z", updatedAt: "2026-12-24T14:26:00Z", author: { id: "kit", handle: "kit", name: "Kit", avatarUrl: null }, attachments, spaces: [], replyCount: 0,
});
const pieceOf = (attachment: PostAttachment, known: CardWork) => {
  const drawn = cardAttachment(post([attachment]), attachment, known, new Map());
  return drawn?.kind === "step" || drawn?.kind === "piece" ? drawn.piece : null;
};

describe("a draft's piece", () => {
  it("is its copy, under the draft's title and the day it was taken, with no address", () => {
    expect(pieceOf(step, work())?.work).toEqual({ key: "p1:1", of: "step", ref: "n2", buildId: "d1", slug: null, title: "Payroll engine", copy, day: "24 Dec" });
    expect(pieceOf(whole, work())?.work).toMatchObject({ of: "session", ref: "s2", slug: null, title: "Payroll engine", copy: session });
  });

  it("is the same to its writer, who can read the draft: its title when it was shared, not the one it has now", () => {
    const own = pieceOf(step, work(build("d1", { status: "draft", title: "Payroll, renamed" })))?.work;
    expect(own).toMatchObject({ slug: null, title: "Payroll engine", copy });
  });

  it("opens the build once the draft is posted, and the copy stays as it was", () => {
    const posted = pieceOf(step, work(build("d1", { title: "Payroll for charities" })))?.work;
    expect(posted).toMatchObject({ slug: "slug-d1", title: "Payroll for charities", copy });
    expect(pieceOf(whole, work(build("d1")))?.changed).toBe(false);
  });

  it("is still here when the draft is deleted, and its ids with it", () => {
    expect(pieceOf({ ...step, buildId: null, nodeId: null }, work())?.work).toMatchObject({ ref: null, slug: null, title: "Payroll engine", copy, day: "24 Dec" });
  });
});

it("a suggested edit and a step written in a reply are not work of one's own", () => {
  expect(pieceOf({ ...step, snapshot: { ...copy, suggestion: true } }, work())?.work).toBeUndefined();
  expect(pieceOf({ ...step, buildId: null, nodeId: null, snapshot: { ...copy, reply_step: true } }, work())?.work).toBeUndefined();
});

describe("a card with an original", () => {
  const under = { earlier: [], original: { of: "step", state: "ok", buildId: "b9", nodeId: "n9" } } as unknown as RepostCard;
  const card = (attachments: PostAttachment[], more: Partial<RepostCard> = {}) =>
    toCardData(post(attachments), { work: work(build("b1")), signed: new Map(), digests: new Map(), reposts: new Map([["p1", { ...under, ...more }]]), now: NOW, hrefOf: () => "/p1", moderator: () => false });

  it("has the writer's own pieces after it, in the order they chose, and never the original again", () => {
    expect(card([original, step, whole, live]).repost?.own?.map((one) => ("gone" in one ? one : [one.of, one.title, one.copy !== null]))).toEqual([["step", "Payroll engine", true], ["session", "Payroll engine", true], ["build", "Build b1", false]]);
    expect(card([original]).repost).not.toHaveProperty("own");
  });

  it("has them from the window while the post is being checked", () => {
    const own = [{ key: "x", of: "step" as const, ref: "n2", buildId: "d1", slug: null, title: "Payroll engine", copy, day: "24 Dec" }];
    expect(card([], { own }).repost?.own).toEqual(own);
  });
});

it("a card asks for the build of a copy, and for none of the draft's steps", () => {
  expect(workNamedBy([post([step, whole])])).toMatchObject({ builds: ["d1"], strips: [], steps: [], making: [] });
});

describe("work that has gone (RP-09)", () => {
  const context = (known: CardWork, reposts: Map<string, RepostCard> = new Map(), threads: Map<string, Post[]> = new Map()) => ({ work: known, signed: new Map(), digests: new Map(), reposts, threads, now: NOW, hrefOf: () => "/p1" });
  const asked = (known: CardWork, ...ids: string[]): CardWork => ({ ...known, asked: new Set(ids) });
  const gone = [{ position: 2, kind: "session" as const, removed: "session" as const }, { position: 4, kind: "step" as const, removed: "builder" as const }];
  const under = { earlier: [], original: { of: "step", state: "ok", buildId: "b9", nodeId: "n9" } } as unknown as RepostCard;

  it("keeps its place on any post, with why", () => {
    const card = toCardData({ ...post([step, live]), gone }, context(work(build("b1"))));
    expect(card.attachments.map((one) => (one.kind === "gone" ? one.text : one.kind))).toEqual(["step", "Session removed", "build", "Removed by the builder"]);
    expect(card.attachments.map((one) => one.key)).toEqual(["p1:1", "p1:2", "p1:3", "p1:4"]);
  });

  it("is under the words of a repost only where it was the writer's own", () => {
    const card = toCardData({ ...post([step]), gone: [{ position: 0, kind: "step", removed: "step" }, ...gone] }, context(work(), new Map([["p1", { earlier: [], original: { of: "step", state: "step" } }]])));
    expect(card.repost?.own?.map((one) => ("gone" in one ? one.gone : one.of))).toEqual(["step", "Session removed", "Removed by the builder"]);
  });

  it("is in the post of a thread that carried it, and the other posts are as they were", () => {
    const later = (id: string, over: Partial<Post>): Post => ({ ...post([]), id, rootId: "p1", threadPosition: 2, ...over });
    const card = toCardData(post([]), context(work(), new Map([["p1", under]]), new Map([["p1", [later("p2", { gone: [{ position: 0, kind: "step", removed: "step" }] }), later("p3", { attachments: [{ ...step, position: 0 }] })]]])));
    expect(card.repost?.later?.map((one) => one.own.map((own) => ("gone" in own ? own.gone : own.of)))).toEqual([["Step removed"], ["step"]]);
  });

  it("is a build taken back to a draft, for everyone and for its writer, until it is posted again", () => {
    const own = (known: CardWork) => toCardData(post([original, live]), context(known, new Map([["p1", under]]))).repost?.own?.map((one) => ("gone" in one ? one.gone : one.of));
    expect(own(asked(work(), "b1"))).toEqual(["Build removed"]);
    expect(own(asked(work(build("b1", { status: "draft" })), "b1"))).toEqual(["Build removed"]);
    expect(own(asked(work(build("b1")), "b1"))).toEqual(["build"]);
  });

  it("isn't said of work that hasn't been read", () => {
    expect(toCardData(post([original, live]), context(work(), new Map([["p1", under]]))).repost).not.toHaveProperty("own");
  });
});

describe("who can take a piece out (RP-09)", () => {
  it("is whoever built it, whoever wrote the post", () => {
    expect(takeOutOf(post([original, live]), work(build("b9", { builderId: "amara" }), build("b1")))).toEqual([{ position: 0, by: ["amara"] }, { position: 3, by: ["kit"] }]);
  });

  it("is also who made a contributed step or session", () => {
    const contributed = { ...original, snapshot: { ...copy, source: { makerId: "noor" } } };
    expect(takeOutOf(post([contributed]), work(build("b9", { builderId: "amara" })))).toEqual([{ position: 0, by: ["amara", "noor"] }]);
    const making = { sessions_meta: { s2: { contributor_id: "noor" } } };
    expect(takeOutOf(post([{ ...whole, snapshot: null }]), work(build("d1", { making })))).toEqual([{ position: 2, by: ["kit", "noor"] }]);
  });

  it("is nobody for a suggested edit, a step written in a reply, a file, or work that has gone", () => {
    const all = work(build("d1"));
    expect(takeOutOf(post([{ ...step, snapshot: { ...copy, suggestion: true } }, { ...step, snapshot: { ...copy, reply_step: true } }, { ...NONE, position: 5, kind: "media", buildId: null, nodeId: null, snapshot: null, mediaPath: "x" }, { ...step, buildId: null }]), all)).toEqual([]);
  });
});
