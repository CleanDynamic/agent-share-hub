// UX-06: the post page's model. Part 1: replies oldest first with pinned ones first, the step filter, two levels drawn and a
// deeper branch counted, and the address.

import { describe, expect, it } from "vitest";

import type { CardBuildFacts } from "@/lib/openbuilds/cardWork";
import type { WallBuildFacts } from "@/lib/openbuilds/postPage";

import { sharedWorkOf } from "./sharedWork";
import { NOW, attachment, entry, postNodes, work } from "./postModel.fixtures";

import { aiLabelLine, postSearch, readPostAddress, repliesByStep, stepsOf, threadItems, threadOrder, type ThreadContext } from "./postModel";

const labels = new Map(stepsOf(postNodes).map((step) => [step.id, step.label]));
const context: ThreadContext = { work, signed: new Map(), liked: new Set(["b"]), now: NOW, stepLabels: labels, handleOf: (id) => (id === "maya-id" ? "maya" : null), canPin: false, canHide: false };

describe("the Thread's order", () => {
  it("puts pinned replies first, in the order they were pinned, then the rest oldest first", () => {
    const replies = [
      entry("a", 50),
      entry("b", 40, { pinnedBy: "maya-id", pinnedAt: "2026-11-04T11:30:00Z" }),
      entry("c", 30),
      entry("d", 60, { pinnedBy: "maya-id", pinnedAt: "2026-11-04T11:00:00Z" }),
      entry("e", 70),
    ];
    expect(threadOrder(replies).map((reply) => reply.id)).toEqual(["d", "b", "e", "a", "c"]);
  });

  it("draws two levels and counts what lies deeper", () => {
    const thread = entry("p1", 100, {
      parentId: null,
      replyCount: 4,
      replies: [entry("a", 50, { replyCount: 3, replies: [entry("a1", 40, { parentId: "a", replyCount: 2 }), entry("a2", 30, { parentId: "a" })] })],
    });
    const [first] = threadItems(thread, context, null);
    expect(first.depth).toBe(0);
    expect(first.children.map((child) => [child.id, child.depth, child.more])).toEqual([
      ["a1", 1, 2],
      ["a2", 1, 0],
    ]);
    // Nothing is drawn a third level in.
    expect(first.children.every((child) => child.children.length === 0)).toBe(true);
  });

  it("says who pinned a reply, whether the reader liked it, and the step it is about", () => {
    const thread = entry("p1", 100, { parentId: null, replies: [entry("b", 40, { pinnedBy: "maya-id", pinnedAt: "2026-11-04T11:30:00Z", aboutNodeId: "n4", likeCount: 2 })] });
    const [item] = threadItems(thread, context, null);
    expect(item).toMatchObject({ pinnedBy: "@maya", liked: true, likes: 2, about: "Step 4 · Prompt", age: "40m" });
  });

  it("MC-14: carries the label beside a reply its author labelled, and only that one", () => {
    const thread = entry("p1", 100, { parentId: null, replies: [entry("b", 40), entry("c", 30)] });
    const items = threadItems(thread, { ...context, labelled: new Set(["b"]) }, null);
    const b = items.find((item) => item.id === "b")!;
    expect(b.aiLabel).toBe(aiLabelLine(thread.replies[0].author?.handle ?? null));
    expect(b.aiLabel).toMatch(/^Mostly written with AI\. Reviewed and posted by /);
    expect(items.find((item) => item.id === "c")!.aiLabel).toBeUndefined();
    expect(threadItems(thread, context, null).every((item) => item.aiLabel === undefined)).toBe(true);
  });
});

describe("the step filter", () => {
  const thread = entry("p1", 100, {
    parentId: null,
    replies: [
      entry("a", 50, { aboutNodeId: "n4", replies: [entry("a1", 45, { parentId: "a", aboutNodeId: "n4" })] }),
      entry("b", 40, { replies: [entry("b1", 35, { parentId: "b", aboutNodeId: "n4" }), entry("b2", 34, { parentId: "b", aboutNodeId: "n2" })] }),
      entry("c", 30, { aboutNodeId: "n2" }),
    ],
  });

  it("shows each reply about the step once, under a parent about it when it has one", () => {
    const items = threadItems(thread, context, "n4");
    expect(items.map((item) => item.id)).toEqual(["a", "b1"]);
    expect(items[0].children.map((child) => child.id)).toEqual(["a1"]);
  });

  it("counts the replies on each step at every depth", () => {
    expect(Object.fromEntries(repliesByStep(thread))).toEqual({ n4: 3, n2: 2 });
  });
});

describe("the address", () => {
  it("takes the space's default view, and a default leaves the address", () => {
    expect(readPostAddress(new URLSearchParams(""), "shared").tab).toBe("shared");
    expect(readPostAddress(new URLSearchParams("view=thread&step=n4"), "shared")).toMatchObject({ tab: "thread", step: "n4" });
    expect(postSearch(new URLSearchParams("step=n4"), { tab: "shared" }, "thread").toString()).toBe("view=shared");
    expect(postSearch(new URLSearchParams("view=shared"), { tab: "thread" }, "thread").toString()).toBe("");
  });

  it("CM-08: keeps the suggested edit Compare is open on, and drops an old Line up steps flag", () => {
    expect(readPostAddress(new URLSearchParams("compare=r1:0"), "thread").compare).toBe("r1:0");
    expect(postSearch(new URLSearchParams("view=shared&lineup=1"), { compare: "r1:0" }, "thread").toString()).toBe("view=shared&compare=r1%3A0");
    expect(postSearch(new URLSearchParams("compare=r1:0"), { compare: null }, "thread").toString()).toBe("");
  });

  it("opens Shared work from an old Wall link", () => {
    expect(readPostAddress(new URLSearchParams("view=wall"), "thread").tab).toBe("shared");
  });
});

/* ── CM-07: Shared work ── */

const cardFacts = (id: string, slug: string, title: string): CardBuildFacts => ({ id, slug, title, madeWith: "Claude Code", status: "published", published_at: "2026-10-01T00:00:00Z" });
const sharedFacts = (id: string, parent: string | null, handle: string | null): WallBuildFacts => ({ id, slug: id, title: id, status: "published", creatorId: "x", parentBuildId: parent, sourceHandle: handle });

describe("Shared work", () => {
  const draftStep = { type: "prompt", title: "Add the redirect URL", payload: { text: "Add the redirect URL to the allow list." } };
  const thread = entry("p1", 200, {
    parentId: null,
    attachments: [attachment("build", { buildId: "b-post" })],
    replies: [
      entry("kit", 90, { attachments: [attachment("build", { buildId: "b-kit" })] }),
      entry("ola", 80, { body: "Words only" }),
      entry("ana", 60, { attachments: [attachment("step", { buildId: "b-ana", nodeId: "n1", snapshot: draftStep })] }),
      entry("jo", 40, { attachments: [attachment("session", { buildId: "b-jo", sessionKey: "s1", snapshot: { type: "session", title: "Session 2", children: [] } })] }),
      entry("kit2", 30, { attachments: [attachment("build", { buildId: "b-kit" })] }),
      entry("hid", 20, { hiddenBy: "sam", attachments: [attachment("build", { buildId: "b-hid" })] }),
    ],
  });
  const extras = {
    work: {
      builds: new Map([
        ["b-post", cardFacts("b-post", "the-scorer", "The scorer")],
        ["b-kit", cardFacts("b-kit", "kits-screener", "Kit's screener")],
        ["b-hid", cardFacts("b-hid", "hidden-one", "Hidden one")],
      ]),
      nodes: new Map(),
    },
    facts: new Map([["b-kit", sharedFacts("b-kit", "b-post", "maya")], ["b-post", { ...sharedFacts("b-post", null, null), title: "The scorer" }]]),
  };

  it("lists every piece of every size, by when it was first shared, the post's own first", () => {
    const cards = sharedWorkOf(thread, extras, NOW);
    expect(cards.map((card) => card.size)).toEqual(["build", "build", "step", "session"]);
    expect(cards.map((card) => card.title)).toEqual(["The scorer", "Kit's screener", "Add the redirect URL", "Session 2"]);
    expect(cards[0].replyIds).toEqual([]);
  });

  it("shows the same piece shared twice once, with every reply that shared it", () => {
    const kit = sharedWorkOf(thread, extras, NOW).filter((card) => card.title === "Kit's screener");
    expect(kit).toHaveLength(1);
    expect(kit[0].replyIds).toEqual(["kit", "kit2"]);
    expect(kit[0]).toMatchObject({ relation: "Rebuilt from The scorer", open: "/b2/kits-screener", rebuildTo: "/rebuild/kits-screener" });
  });

  it("shows a draft's piece as the copy taken when it was shared, never the live draft", () => {
    const step = sharedWorkOf(thread, extras, NOW).find((card) => card.size === "step");
    expect(step?.relation).toMatch(/^Shared from a draft on /);
    expect(step?.sideLine).toBe("Step by @ana · from a draft".replace("@ana", step?.who ?? ""));
    expect(step?.open).toBeNull();
    expect(step?.saveable).toBeNull();
    expect(step?.step).toMatchObject({ kind: "copy" });
    expect(JSON.stringify(step)).not.toMatch(/updated .* ago/);
  });

  it("leaves out a hidden reply's pieces, and lists nothing for a hidden post", () => {
    expect(sharedWorkOf(thread, extras, NOW).some((card) => card.title === "Hidden one")).toBe(false);
    expect(sharedWorkOf({ ...thread, hiddenBy: "sam" }, extras, NOW)).toEqual([]);
  });
});
