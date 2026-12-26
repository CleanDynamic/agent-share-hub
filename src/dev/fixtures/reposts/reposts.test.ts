// RP-00 Part 2: the sample community holds together, and says what the pictures say.
import { describe, expect, it } from "vitest";

import { sessionsMetaOf, sessionOrderOf } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import { stepGroups } from "@/lib/build/stepGroups";
import type { NodeTree } from "@/lib/build/types";

import { MEMBER } from "../../../../e2e/pagestate/network";
import * as sample from ".";

const { ATTACHMENTS, BUILDS, ENGINE_STEPS, KIT, KIT_FOLLOWS, NODES, PEOPLE, POST, POSTS, REPOSTS, REPOSTS_SEED, SESSION, STEP } = sample;
const has = (rows: readonly { id: string }[], id: string | null) => id === null || rows.some((row) => row.id === id);
const everyChain = (["step", "session", "build"] as const).map(sample.chain);
const allPosts = [...POSTS, ...everyChain.flatMap((one) => one.posts)];
const allAttachments = [...ATTACHMENTS, ...everyChain.flatMap((one) => one.attachments)];
const allReposts = [...REPOSTS, ...everyChain.flatMap((one) => one.reposts)];
const buildOf = (id: string | null) => BUILDS.find((build) => build.id === id);

describe("the reposts sample", () => {
  it("is read by Kit, whom the walks sign in as", () => {
    expect(KIT.id).toBe(MEMBER.id);
  });

  it("points only at rows it has, and gives every row its own id", () => {
    for (const post of allPosts) {
      expect(has(PEOPLE, post.author_id)).toBe(true);
      expect(has(allPosts, post.parent_id) && has(allPosts, post.root_id)).toBe(true);
    }
    for (const row of [...allAttachments, ...allReposts]) {
      expect(has(BUILDS, row.build_id) && has(NODES, row.node_id)).toBe(true);
      if (row.build_id && row.session_key) expect(sessionOrderOf(buildOf(row.build_id)!.making as never)).toContain(row.session_key);
      if (row.node_id) expect(NODES.find((node) => node.id === row.node_id)?.build_id).toBe(row.build_id);
    }
    for (const row of allAttachments) expect(has(allPosts, row.post_id) && has(allPosts, row.ref_post_id)).toBe(true);
    for (const row of allReposts) expect(has(PEOPLE, row.user_id) && has(allPosts, row.post_id)).toBe(true);
    for (const rows of [allPosts, allReposts, NODES, BUILDS]) expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  });

  it("keeps the later posts of a thread out of its replies", () => {
    const under = POSTS.filter((post) => post.parent_id === POST.thread);
    const later = under.filter((post) => post.thread_position !== null);
    expect(later.map((post) => post.thread_position)).toEqual([2, 3]);
    expect(later.every((post) => post.author_id === sample.ANA.id)).toBe(true);
    for (const root of POSTS.filter((post) => post.parent_id === null)) {
      const replies = POSTS.filter((post) => post.root_id === root.id && post.id !== root.id && post.thread_position === null);
      // The two whose replies no picture opens carry only the count the feed shows.
      expect(root.reply_count).toBe(root.id === POST.priyaOnStep ? 4 : root.id === POST.anaOnSession ? 2 : replies.length);
    }
  });

  it("gives each repost with words one original, and a step in it a copy", () => {
    for (const post of allPosts.filter((one) => one.is_repost)) {
      expect(post.parent_id === null && post.title === null && post.kind === null).toBe(true);
      const originals = allAttachments.filter((row) => row.post_id === post.id && row.role === "original");
      expect(originals).toHaveLength(1);
      expect(originals[0].snapshot !== null).toBe(originals[0].kind === "step");
    }
  });

  it("passes on nothing from a draft, and shows a draft's work only as a copy", () => {
    for (const row of allReposts) if (row.build_id) expect(buildOf(row.build_id)?.status).toBe("published");
    for (const row of allAttachments.filter((one) => buildOf(one.build_id)?.status === "draft")) {
      expect(row.role).toBe("own");
      expect(row.snapshot).not.toBeNull();
    }
  });

  it("has Kit following everyone who passes something on, and not Maya", () => {
    expect(KIT_FOLLOWS.map((person) => person.username).sort()).toEqual(["amara", "ana", "lee", "priya", "tom"]);
  });

  it("is the calculator's own Step 4, Step 5 and Session 3, and Kit's own four sessions", () => {
    const tree = nestNodes(NODES.filter((node) => node.build_id === sample.CALCULATOR_ID) as never) as NodeTree[];
    const numberOf = (id: string) => stepGroups(tree).find((group) => group.id === id || group.pieces.some((piece) => piece.id === id && piece.role === "instruction"))?.number;
    expect([numberOf(STEP[9]), numberOf(STEP[11])]).toEqual(["4", "5"]);
    expect(sessionOrderOf(sample.calculator.making as never).indexOf(SESSION.engine)).toBe(2);
    expect(stepGroups(tree).filter((group) => (NODES.find((node) => node.id === group.id)?.payload.session ?? "") === SESSION.engine)).toHaveLength(ENGINE_STEPS);
    expect(Object.values(sessionsMetaOf(sample.payroll.build.making as never)).map((one) => one.title)).toEqual(["The rules", "The engine", "Rounding", "The payslip page"]);
    const payroll = nestNodes(sample.payroll.nodes as never) as NodeTree[];
    expect(stepGroups(payroll).map((group) => group.number)).toEqual(["1", "2", "3", "4", "5"]);
    expect(stepGroups(payroll)[1].pieces.map((piece) => piece.number)).toContain("2.1");
  });

  it("names no real bank, and uses no word the series puts out", () => {
    const said = JSON.stringify(REPOSTS_SEED);
    expect(said).not.toMatch(/Coutts/);
    expect([...allPosts.map((post) => post.body)].join(" ")).not.toMatch(/\b(reblog|retweet|quote post|QRT|viral|impressions)\b/i);
  });
});

describe("every state of a repost (RP-09)", () => {
  const cards = (of: "step" | "session" | "build") => {
    const start = sample.everyState(of);
    const db = sample.repostsDatabase(start);
    const ids = start.posts.filter((post) => post.is_repost && !post.deleted_at).map((post) => post.id);
    return { start, db, cards: db.rpcs.get_repost_cards({ p_ids: ids }) as { post_id: string; earlier: { state: string }[]; original: { of: string; state: string } }[] };
  };

  it.each(["step", "session", "build"] as const)("answers why for each, and nothing else: %s", (of) => {
    const { cards: all } = cards(of);
    const says = (name: sample.StateName) => {
      const card = all.find((one) => one.post_id === sample.statePost(of, name));
      return card && `${card.earlier.map((one) => one.state).join(" ")}|${card.original.state}`;
    };
    expect(["changed", "removed", "builder", "draft", "post-removed", "further-removed", "post-blocked", "post-unavailable", "post-hidden", "all-gone", "thread"].map((name) => says(name as sample.StateName))).toEqual(
      ["|ok", `|${of}`, "|builder", "|build", "removed|ok", "ok removed|ok", "blocked ok|ok", "unavailable ok|ok", "hidden ok|ok", `removed|${of}`, "|ok"]);
    expect(says("hidden-work")).toBe(of === "step" ? "|hidden" : undefined);
    const said = JSON.stringify(all);
    for (const held of Object.values(sample.WITHHELD)) expect(said).not.toContain(held);
    for (const person of [sample.ANA, sample.TOM, sample.LEE]) expect(said).not.toContain(person.id);
  });

  it("gives Following none of the people who are blocked, and nothing that is hidden", () => {
    const { db } = cards("step");
    const said = JSON.stringify(db.rpcs.get_build_feed({ only_following: true }));
    for (const person of [sample.ANA, sample.TOM, sample.LEE]) expect(said).not.toContain(person.id);
    expect(JSON.stringify(sample.repostsDatabase().rpcs.get_build_feed({ only_following: true }))).toContain(sample.TOM.id);
  });

  it("reads each table as row security does", () => {
    const { db, start } = cards("step");
    const { reads } = db;
    const rows = (name: sample.StateName) => start.attachments.filter((row) => row.post_id === sample.statePost("step", name)).filter(reads.post_attachments);
    expect(rows("hidden-work")).toEqual([]);
    expect(rows("removed")).toHaveLength(1);
    expect(sample.BUILDS.filter(reads.builds).map((build) => build.status === "draft" ? build.creator_id : "posted")).not.toContain(PEOPLE[2].id);
    expect(db.tables.blocks.filter(reads.user_blocks)).toHaveLength(1);
    // Someone the builder blocked is given no row that names the work.
    const across = sample.repostsDatabase({ blocks: [{ blocker_id: sample.AMARA.id, blocked_id: KIT.id }] });
    expect(ATTACHMENTS.filter((row) => row.role === "original").filter(across.reads.post_attachments)).toEqual([]);
  });

  it("takes everything of a step out when it is deleted, and out of sight while it is hidden", () => {
    const db = sample.repostsDatabase();
    const original = () => (db.rpcs.get_repost_cards({ p_ids: [POST.priyaOnStep] }) as { original: Record<string, unknown> }[])[0].original;
    db.happens.stepHidden(STEP[9], true);
    expect(original()).toEqual({ of: "step", state: "hidden" });
    expect(() => db.rpcs.toggle_repost({ _kind: "step", _build: sample.CALCULATOR_ID, _node: STEP[9], _on: true })).toThrow("That step is hidden, so it can't be reposted.");
    db.happens.stepHidden(STEP[9], false);
    expect(original()).toMatchObject({ state: "ok", node_id: STEP[9] });
    db.happens.stepDeleted(STEP[9]);
    expect(original()).toEqual({ of: "step", state: "step" });
    db.happens.buildDeleted(sample.CALCULATOR_ID);
    expect(original()).toEqual({ of: "step", state: "build" });
  });
});
