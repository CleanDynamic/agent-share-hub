// UX-06: the post page's model. Part 1: replies oldest first with pinned ones first, the step filter, two levels drawn and a
// deeper branch counted, and the address.

import { describe, expect, it } from "vitest";

import type { CardBuildFacts } from "@/lib/openbuilds/cardWork";
import type { WallBuildFacts } from "@/lib/openbuilds/postPage";

import { NOW, attachment, entry, postNodes, work } from "./postModel.fixtures";
import type { LineStepRow } from "@/lib/openbuilds/postPage";

import { lineUpOf, lineUpOffered, rebuildsInReplies, postSearch, wallCards, readPostAddress, repliesByStep, stepsOf, threadItems, threadOrder, type ThreadContext } from "./postModel";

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
    expect(readPostAddress(new URLSearchParams(""), "wall").tab).toBe("wall");
    expect(readPostAddress(new URLSearchParams("view=thread&step=n4"), "wall")).toMatchObject({ tab: "thread", step: "n4" });
    expect(postSearch(new URLSearchParams("step=n4"), { tab: "wall" }, "thread").toString()).toBe("view=wall");
    expect(postSearch(new URLSearchParams("view=wall&lineup=1"), { tab: "thread" }, "thread").toString()).toBe("");
  });
});

/* ── Part 5: the Wall ── */


const cardFacts = (id: string, slug: string, title: string): CardBuildFacts => ({ id, slug, title, madeWith: "Claude Code", status: "published", published_at: "2026-10-01T00:00:00Z" });
const wallFacts = (id: string, parent: string | null, handle: string | null): WallBuildFacts => ({ id, slug: id, title: id, status: "published", creatorId: "x", parentBuildId: parent, sourceHandle: handle });

describe("the Wall's cards", () => {
  const thread = entry("p1", 200, {
    parentId: null,
    attachments: [attachment("build", { buildId: "b-post" })],
    replies: [
      entry("kit", 90, { attachments: [attachment("build", { buildId: "b-kit" })] }),
      entry("ola", 80, { body: "Words only" }),
      entry("jo", 70, { attachments: [attachment("build", { buildId: "b-jo" })], pinnedBy: "sam", pinnedAt: "2026-11-04T11:00:00Z" }),
      entry("ana", 20, { attachments: [attachment("build", { buildId: "b-ana-draft", snapshot: { type: "build", title: "Ana's screener", children: [{ id: "c1", payload: { session: "s1" } }, { id: "c2", payload: { session: "s2" } }, { id: "c3", payload: { session: "s2" } }] } })] }),
    ],
  });
  const extras = {
    work: { builds: new Map([["b-kit", cardFacts("b-kit", "kits-screener", "Kit's screener")], ["b-jo", cardFacts("b-jo", "jos-screener", "Jo's screener")]]), nodes: new Map() },
    facts: new Map([["b-kit", wallFacts("b-kit", "b-post", "maya")], ["b-jo", wallFacts("b-jo", null, null)]]),
  };

  it("draws only the replies that hold builds, pinned first", () => {
    expect(wallCards(thread, extras, NOW).map((card) => card.replyId)).toEqual(["jo", "kit", "ana"]);
  });

  it("names a rebuild's source and a new build as new", () => {
    const [jo, kit] = wallCards(thread, extras, NOW);
    // Synth 11: no harness beside the build, and no reproduction count on the card.
    expect(kit).toMatchObject({ kind: "published", title: "Kit's screener", line: "Rebuilt from @maya", to: "/b2/kits-screener", rebuildTo: "/rebuild/kits-screener", pinned: false });
    expect(jo).toMatchObject({ kind: "published", line: "new build", pinned: true });
    expect(kit).not.toHaveProperty("plaque");
  });

  it("draws a build attached from a draft as in progress, with its sessions and when it was updated", () => {
    const ana = wallCards(thread, extras, NOW)[2];
    expect(ana).toMatchObject({ kind: "in-progress", title: "Ana's screener", line: "In progress · 2 sessions", updated: "updated 20m ago" });
  });
});

/* ── Part 6: Line up steps ── */

const row = (buildId: string, id: string, position: number, type: string, title: string, words: string, extra: Partial<LineStepRow> = {}): LineStepRow => ({
  id,
  build_id: buildId,
  parent_id: null,
  type,
  title,
  position,
  is_gap: false,
  tested: null,
  setup: null,
  step: null,
  text: type === "prompt" ? words : null,
  source: type === "code" ? words : null,
  ...extra,
});

describe("Line up steps", () => {
  const replies = [
    entry("kit", 90, { attachments: [attachment("build", { buildId: "b-kit" })] }),
    entry("ola", 80, { attachments: [attachment("build", { buildId: "b-ola" })] }),
    entry("jo", 70, { attachments: [attachment("build", { buildId: "b-jo" })] }),
    entry("new", 60, { attachments: [attachment("build", { buildId: "b-new" })] }),
  ];
  const thread = entry("p1", 200, { parentId: null, attachments: [attachment("build", { buildId: "b-post" })], replies });
  const facts = new Map([
    ["b-kit", { id: "b-kit", slug: "k", title: "k", status: "published", creatorId: "kit", parentBuildId: "b-post", sourceHandle: "sam" }],
    ["b-ola", { id: "b-ola", slug: "o", title: "o", status: "published", creatorId: "ola", parentBuildId: "b-post", sourceHandle: "sam" }],
    ["b-jo", { id: "b-jo", slug: "j", title: "j", status: "published", creatorId: "jo", parentBuildId: "b-post", sourceHandle: "sam" }],
    ["b-new", { id: "b-new", slug: "n", title: "n", status: "published", creatorId: "x", parentBuildId: null, sourceHandle: null }],
  ]);
  const steps = new Map([
    ["b-post", [row("b-post", "p1s", 0, "prompt", "Take the CV", "Read the CV."), row("b-post", "p2s", 1, "code", "Rubric", "score = 0"), row("b-post", "p3s", 2, "prompt", "Score", "Score it."), row("b-post", "p4s", 3, "prompt", "Summarise", "Sum up.")]],
    // Kit changed Step 4's words; Ola changed Step 2 to a prompt and Step 4's words; Jo has Step 3 still open and changed Step 4.
    ["b-kit", [row("b-kit", "k1", 0, "prompt", "Take the CV", "Read the CV."), row("b-kit", "k2", 1, "code", "Rubric", "score = 0"), row("b-kit", "k3", 2, "prompt", "Score", "Score it."), row("b-kit", "k4", 3, "prompt", "Summarise", "Sum up in three lines."), row("b-kit", "k5", 4, "prompt", "Email", "Send it.")]],
    ["b-ola", [row("b-ola", "o1", 0, "prompt", "Take the CV", "Read the CV."), row("b-ola", "o2", 1, "prompt", "Rubric", "Ask for a score."), row("b-ola", "o3", 2, "prompt", "Score", "Score it."), row("b-ola", "o4", 3, "prompt", "Summarise", "Sum it up briefly.")]],
    ["b-jo", [row("b-jo", "j1", 0, "prompt", "Take the CV", "Read the CV."), row("b-jo", "j2", 1, "code", "Rubric", "score = 0"), row("b-jo", "j3", 2, "prompt", "Score", "", { is_gap: true }), row("b-jo", "j4", 3, "prompt", "Summarise", "Other words.")]],
  ]);

  it("is offered only with two or more rebuilds of the post's build in replies", () => {
    expect(rebuildsInReplies(thread, "b-post", facts).map((entry) => entry.buildId)).toEqual(["b-kit", "b-ola", "b-jo"]);
    expect(lineUpOffered(3)).toBe(true);
    expect(lineUpOffered(1)).toBe(false);
    expect(rebuildsInReplies(thread, null, facts)).toEqual([]);
  });

  it("marks a step changed when its kind or its words differ from the post's build at the same number", () => {
    const lineUp = lineUpOf(thread, "b-post", { steps, facts });
    expect(lineUp.steps).toBe(5);
    expect(lineUp.rows.map((entry) => entry.name)).toEqual(["The post", "@kit", "@ola", "@jo"]);
    const changed = (name: string) => lineUp.rows.find((entry) => entry.name === name)!.cells.map((cell) => (cell === null ? "-" : cell.open ? "open" : cell.changed ? "x" : "."));
    expect(changed("The post")).toEqual([".", ".", ".", ".", "-"]);
    // A step the post's build does not have is a change.
    expect(changed("@kit")).toEqual([".", ".", ".", "x", "x"]);
    expect(changed("@ola")).toEqual([".", "x", ".", "x", "-"]);
    expect(changed("@jo")).toEqual([".", ".", "open", "x", "-"]);
  });

  it("states one fact, from the finished builds only: the step changed by the most of them", () => {
    expect(lineUpOf(thread, "b-post", { steps, facts }).sentence).toBe("2 of 2 finished builds changed Step 4.");
  });

  it("says nothing when no finished build changed a step", () => {
    const same = new Map([...steps, ["b-kit", steps.get("b-post")!.map((entry) => ({ ...entry, build_id: "b-kit" }))], ["b-ola", steps.get("b-post")!.map((entry) => ({ ...entry, build_id: "b-ola" }))]]);
    expect(lineUpOf(thread, "b-post", { steps: same, facts }).sentence).toBeNull();
  });
});

describe("Line up steps, group by group (SW-03 P4)", () => {
  const replies = [entry("kit", 90, { attachments: [attachment("build", { buildId: "b-kit" })] }), entry("jo", 70, { attachments: [attachment("build", { buildId: "b-jo" })] })];
  const thread = entry("p1", 200, { parentId: null, attachments: [attachment("build", { buildId: "b-post" })], replies });
  const facts = new Map([
    ["b-kit", { id: "b-kit", slug: "k", title: "k", status: "published", creatorId: "kit", parentBuildId: "b-post", sourceHandle: "sam" }],
    ["b-jo", { id: "b-jo", slug: "j", title: "j", status: "published", creatorId: "jo", parentBuildId: "b-post", sourceHandle: "sam" }],
  ]);
  const inside = (buildId: string, id: string, parent: string, position: number, type: string, title: string, words: string) => row(buildId, id, position, type, title, words, { parent_id: parent, step: true });
  const steps = new Map([
    // The post: Step 1 is a prompt with a dataset and a code tile sent with it; Step 2 a prompt alone.
    ["b-post", [row("b-post", "p1", 0, "prompt", "Plan", "Plan it."), inside("b-post", "p1d", "p1", 1, "dataset", "tickets.csv", ""), inside("b-post", "p1c", "p1", 2, "code", "Trace", "boom"), row("b-post", "p2", 1, "prompt", "Build", "Build it.")]],
    // Kit swapped the code tile's words and added a picture to Step 1.
    ["b-kit", [row("b-kit", "k1", 0, "prompt", "Plan", "Plan it."), inside("b-kit", "k1d", "k1", 1, "dataset", "tickets.csv", ""), inside("b-kit", "k1c", "k1", 2, "code", "Trace", "bang"), inside("b-kit", "k1p", "k1", 3, "document", "shot.png", ""), row("b-kit", "k2", 1, "prompt", "Build", "Build it.")]],
    // Jo's build was made before SW-02: every step a group of one.
    ["b-jo", [row("b-jo", "j1", 0, "prompt", "Plan", "Plan it."), row("b-jo", "j2", 1, "prompt", "Build", "Build it.")]],
  ]);
  const lineUp = lineUpOf(thread, "b-post", { steps, facts });
  const marks = (name: string) => lineUp.rows.find((one) => one.name === name)!.cells.map((cell) => (cell === null ? "-" : cell.changed ? "x" : "."));

  it("has a column per step, then one per tile inside it, and one for a tile with no partner", () => {
    expect(lineUp.columns.map((column) => column.label)).toEqual(["Step 1", "Step 1.2", "Step 1.3", "Step 1.4", "Step 2"]);
  });

  it("pairs the tiles inside each step; a tile with no partner leaves an empty cell and never shifts the row", () => {
    expect(marks("The post")).toEqual([".", ".", ".", "-", "."]);
    expect(marks("@kit")).toEqual([".", ".", "x", "x", "."]);
    expect(marks("@jo")).toEqual([".", "-", "-", "-", "."]);
  });

  it("counts a step changed when a tile of its group changed", () => {
    expect(lineUp.sentence).toBe("1 of 2 finished builds changed Step 1.");
  });
});

describe("Line up steps with setup and built pieces (SW-05a Part 3)", () => {
  const replies = [entry("kit", 90, { attachments: [attachment("build", { buildId: "b-kit" })] }), entry("jo", 70, { attachments: [attachment("build", { buildId: "b-jo" })] })];
  const thread = entry("p1", 200, { parentId: null, attachments: [attachment("build", { buildId: "b-post" })], replies });
  const facts = new Map([
    ["b-kit", { id: "b-kit", slug: "k", title: "k", status: "published", creatorId: "kit", parentBuildId: "b-post", sourceHandle: "sam" }],
    ["b-jo", { id: "b-jo", slug: "j", title: "j", status: "published", creatorId: "jo", parentBuildId: "b-post", sourceHandle: "sam" }],
  ]);
  const at = (buildId: string, id: string, position: number, type: string, title: string, words: string, session: string, extra: Partial<LineStepRow> = {}) => row(buildId, id, position, type, title, words, { session, ...extra });
  const claude = (buildId: string, id: string, session: string, words: string) => row(buildId, id, 0.5, "document", "CLAUDE.md", words, { text: words, setup: { session, kind: "instructions" } });
  const steps = new Map([
    // The post: Session 1 has CLAUDE.md as setup and one step; Session 2 has two steps and built nothing.
    ["b-post", [claude("b-post", "ps", "s1", "Be brief"), at("b-post", "p1", 1, "prompt", "Plan", "Plan it.", "s1"), at("b-post", "p2", 2, "prompt", "Build", "Build it.", "s2"), at("b-post", "p3", 3, "prompt", "Ship", "Ship it.", "s2")]],
    // Kit's Step 2 built an agent: it has no partner in the post, so it is a column of its own, after Session 2's steps.
    ["b-kit", [claude("b-kit", "ks", "s1", "Be brief"), at("b-kit", "k1", 1, "prompt", "Plan", "Plan it.", "s1"), at("b-kit", "k2", 2, "prompt", "Build", "Build it.", "s2"), at("b-kit", "k3", 3, "prompt", "Ship", "Ship it.", "s2"), at("b-kit", "ka", 4, "agent_config", "Ticket router", "", "s2", { made_by: "k2" })]],
    // Jo changed CLAUDE.md's words and built nothing.
    ["b-jo", [claude("b-jo", "js", "s1", "Be very brief"), at("b-jo", "j1", 1, "prompt", "Plan", "Plan it.", "s1"), at("b-jo", "j2", 2, "prompt", "Build", "Build it.", "s2"), at("b-jo", "j3", 3, "prompt", "Ship", "Ship it.", "s2")]],
  ]);
  const lineUp = lineUpOf(thread, "b-post", { steps, facts });
  const cells = (name: string) => lineUp.rows.find((one) => one.name === name)!.cells.map((cell) => (cell === null ? "-" : cell.changed ? `x ${cell.title}` : cell.title));

  it("puts setup items at the top of their session and built pieces after its steps, numbering only the steps", () => {
    expect(lineUp.steps).toBe(3);
    expect(lineUp.columns.map((column) => column.label)).toEqual(["Session 1 setup", "Step 1", "Step 2", "Step 3", "Built in Session 2"]);
    expect(new Set(lineUp.columns.map((column) => column.key)).size).toBe(lineUp.columns.length);
  });

  it("pairs the pieces; a built piece on one side only leaves an empty cell", () => {
    expect(cells("The post")).toEqual(["CLAUDE.md", "Plan", "Build", "Ship", "-"]);
    expect(cells("@kit")).toEqual(["CLAUDE.md", "Plan", "Build", "Ship", "x Ticket router"]);
    expect(cells("@jo")).toEqual(["x CLAUDE.md", "Plan", "Build", "Ship", "-"]);
  });

  it("names no step changed for a change to a setup item or a built piece", () => {
    expect(lineUp.sentence).toBeNull();
  });
});

describe("Line up steps and an agent's system prompt (SW-11a)", () => {
  const replies = [entry("kit", 90, { attachments: [attachment("build", { buildId: "b-kit" })] }), entry("jo", 70, { attachments: [attachment("build", { buildId: "b-jo" })] })];
  const thread = entry("p1", 200, { parentId: null, attachments: [attachment("build", { buildId: "b-post" })], replies });
  const facts = new Map([
    ["b-kit", { id: "b-kit", slug: "k", title: "k", status: "published", creatorId: "kit", parentBuildId: "b-post", sourceHandle: "sam" }],
    ["b-jo", { id: "b-jo", slug: "j", title: "j", status: "published", creatorId: "jo", parentBuildId: "b-post", sourceHandle: "sam" }],
  ]);
  const agent = (buildId: string, system: string) => row(buildId, `${buildId}-a`, 1, "agent_config", "Router", "", { system_prompt: system });
  const steps = new Map([["b-post", [agent("b-post", "Route by category.")]], ["b-kit", [agent("b-kit", "Route by category.")]], ["b-jo", [agent("b-jo", "Route by category, then by urgency.")]]]);

  it("is its own column under the agent's step, headed System prompt, and marked changed when its words differ", () => {
    const lineUp = lineUpOf(thread, "b-post", { steps, facts });
    expect(lineUp.columns.map((column) => column.label)).toEqual(["Step 1", "Step 1.2"]);
    const cells = (name: string) => lineUp.rows.find((entry) => entry.name === name)!.cells.map((cell) => (cell === null ? "-" : cell.changed ? "x" : "."));
    expect(lineUp.rows[0].cells[1]?.title).toBe("System prompt");
    expect(cells("@kit")).toEqual([".", "."]);
    expect(cells("@jo")).toEqual([".", "x"]);
    expect(lineUp.sentence).toBe("1 of 2 finished builds changed Step 1.");
  });
});
