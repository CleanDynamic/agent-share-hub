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
