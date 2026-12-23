// CN-05: which builds were posted as an answer, why a card is in the feed, and what is new in a step's thread. All pure.

import { describe, expect, it } from "vitest";

import { stepThreadsOf, type StepThreadRow } from "@/lib/watch/stepThreads";

import { answersOf, type AnswerRow } from "./answers";
import { NO_TIES, cardReason } from "./cardReasons";

describe("answersOf", () => {
  const build = { id: "b1", makerId: "sun", at: "2026-12-10T10:00:00Z" };
  const row = (over: Partial<NonNullable<AnswerRow["post"]>> = {}): AnswerRow => ({
    build_id: "b1",
    post: { id: "r1", root_id: "t1", author_id: "sun", created_at: "2026-12-10T10:00:04Z", root: { title: "Keeping layouts consistent", body: "", hidden_by: null, post_spaces: [{ space: { name: "Design systems" } }] }, ...over },
  });
  it("is the maker's own reply, within ten minutes of posting", () => {
    expect(answersOf([row()], [build]).get("b1")).toEqual({ rootId: "t1", replyId: "r1", topic: "Keeping layouts consistent", space: "Design systems" });
  });
  it("is not a later share, someone else's share, one before the build, or one under a hidden topic", () => {
    for (const other of [row({ created_at: "2026-12-10T10:10:01Z" }), row({ author_id: "maya" }), row({ created_at: "2026-12-10T09:59:59Z" }), row({ root: { title: "x", hidden_by: "mod" } })]) {
      expect(answersOf([other], [build]).size).toBe(0);
    }
  });
});

describe("cardReason", () => {
  const ties = { followed: new Set(["maya"]), saved: new Set(["src"]) };
  it("gives one, the first that holds", () => {
    expect(cardReason({ scope: "everyone", authorId: "maya", space: "Design systems", parentBuildId: "src" }, ties)).toBe("Design systems");
    expect(cardReason({ scope: "everyone", authorId: "maya", parentBuildId: "src" }, ties)).toBe("Following");
    expect(cardReason({ scope: "everyone", authorId: "dax", parentBuildId: "src" }, ties)).toBe("Rebuild of a saved build");
    expect(cardReason({ scope: "everyone", authorId: "dax" }, ties)).toBeNull();
    expect(cardReason({ scope: "everyone", authorId: "maya" }, NO_TIES)).toBeNull();
  });
  it("on Following names only a followed topic", () => {
    expect(cardReason({ scope: "following", authorId: "maya", parentBuildId: "src" }, ties)).toBeNull();
    expect(cardReason({ scope: "following", authorId: "dax", topic: "Claude Code" }, ties)).toBe("Claude Code");
  });
});

describe("stepThreadsOf", () => {
  const names = { builds: new Map([["b1", { slug: "bakery", title: "Bakery site" }]]), steps: new Map([["n1", "Build the homepage"]]) };
  const row = (id: string, author: string, minute: number, over: Partial<StepThreadRow> = {}): StepThreadRow => ({ id, build_id: "b1", node_id: "n1", parent_id: null, author_id: author, created_at: `2026-12-10T10:${String(minute).padStart(2, "0")}:00Z`, is_hidden: false, ...over });
  const rows = [row("c1", "maya", 1), row("c2", "me", 2, { node_id: null, parent_id: "c1" }), row("c3", "maya", 3, { node_id: null, parent_id: "c1" }), row("c4", "dax", 4)];

  it("counts what others said after the read point, a reply under its comment's step, and opens at the first", () => {
    expect(stepThreadsOf(rows, names, new Map(), "me")).toEqual([
      { address: "/b2/bakery#node-n1", buildId: "b1", build: "Bakery site", step: "Build the homepage", slug: "bakery", unseen: 2, firstUnseen: "c3", at: "2026-12-10T10:04:00Z" },
    ]);
    expect(stepThreadsOf(rows, names, new Map([["/b2/bakery#node-n1", "2026-12-10T10:03:00Z"]]), "me")[0]).toMatchObject({ unseen: 1, firstUnseen: "c4" });
    expect(stepThreadsOf(rows, names, new Map([["/b2/bakery#node-n1", "2026-12-10T10:05:00Z"]]), "me")).toEqual([]);
  });
  it("leaves out threads the reader never wrote in, hidden comments and comments on the whole build", () => {
    expect(stepThreadsOf(rows, names, new Map(), "someone")).toEqual([]);
    expect(stepThreadsOf([row("c1", "me", 1), row("c2", "maya", 2, { is_hidden: true }), row("c3", "maya", 3, { node_id: null })], names, new Map(), "me")).toEqual([]);
  });
});
