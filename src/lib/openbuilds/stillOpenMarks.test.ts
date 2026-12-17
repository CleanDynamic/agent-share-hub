// UX-08 P1: the still-open marks of a draft. CM-04: publishing posts nothing. CM-11: stillOpen.ts is gone.

import { existsSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import type { NodeTree } from "@/lib/build/types";

import { stillOpenMarksOf } from "./stillOpenMarks";

const node = (id: string, over: Partial<NodeTree> = {}): NodeTree => ({ id, build_id: "b1", parent_id: null, type: "prompt", title: null, note: null, payload: {}, position: 1, source_ref: null, event_id: null, is_gap: false, created_at: "", children: [], ...over }) as unknown as NodeTree;

const MAKING = {
  sessions_meta: { "typed-s2": { tool: "claude", date: "2026-11-01", open: { problem: "The deploy session" } } },
  workstreams: [{ key: "ws-a", name: "Part A", open: { problem: "A next session for retries" } }],
};
const TREE = [node("n1"), node("n2", { is_gap: true, payload: { gap_problem: "  The retry logic  " } as never })];

describe("UX-08 P1 · the marks", () => {
  it("are the parts, the sessions and the step tiles marked, in that order", () => {
    expect(stillOpenMarksOf(MAKING, TREE)).toEqual([
      { size: "part", key: "ws-a", problem: "A next session for retries" },
      { size: "session", key: "typed-s2", problem: "The deploy session" },
      { size: "step", key: "n2", problem: "The retry logic" },
    ]);
    expect(stillOpenMarksOf({}, [node("n1")])).toEqual([]);
  });
});

describe("CM-04 Part 1 · publishing posts nothing", () => {
  const read = (path: string) => readFileSync(path, "utf8");
  it("the composer's publish no longer starts posts for the marks", () => {
    const compose = read("src/pages/site/compose/ComposePage.tsx");
    expect(compose).not.toMatch(/stillOpenTopics|startStillOpenTopics|createPost/);
    // CM-11: stillOpen.ts, which once posted the marks, is gone.
    expect(existsSync("src/lib/openbuilds/stillOpen.ts")).toBe(false);
  });
  it("the checklist has no space choice for still-open posts", () => {
    expect(read("src/pages/site/compose/SandboxPage.tsx")).not.toMatch(/StillOpenSpaces|opensIn/);
    expect(read("src/lib/build/publishChecklist.ts")).not.toMatch(/opensTitle|opensWords|opens\?:|still-open/);
  });
});
