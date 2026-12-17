// CM-09 Part 2: Your threads and Waiting for a first reply, worked out.

import { describe, expect, it } from "vitest";

import type { PostFollow, ThreadReply, YourThreadsData } from "@/lib/openbuilds/follows";

import { THREADS_COPY, waitingRowsOf, yourThreadsOf } from "./yourThreads";

const now = Date.parse("2026-12-17T12:00:00Z");
const follow = (postId: string, over: Partial<PostFollow> = {}): PostFollow => ({ postId, level: "direct", suggestions: true, reason: "replied", lastReadAt: null, createdAt: "2026-12-01T00:00:00Z", ...over });
const root = (id: string, authorId = "sam") => ({ id, title: `Post ${id}`, body: "", kind: null, authorId, createdAt: "2026-12-01T00:00:00Z" });
const reply = (id: string, rootId: string, parentId: string, authorId: string, createdAt: string): ThreadReply => ({ id, rootId, parentId, authorId, createdAt });

const data = (over: Partial<YourThreadsData>): YourThreadsData => ({ me: "me", follows: [], roots: [], replies: [], mentions: new Set(), ...over });

describe("your threads", () => {
  it("orders threads by the latest event the reader would hear about", () => {
    const rows = yourThreadsOf(
      data({
        follows: [follow("a", { level: "all" }), follow("b", { level: "all" })],
        roots: [root("a"), root("b")],
        replies: [reply("a1", "a", "a", "x", "2026-12-10T00:00:00Z"), reply("b1", "b", "b", "x", "2026-12-16T00:00:00Z")],
      }),
      now,
    );
    expect(rows.map((row) => row.id)).toEqual(["b", "a"]);
    expect(rows[0].line).toBe(`${THREADS_COPY.why.replied} · 1d`);
  });

  it("counts what came after the last read and goes to the first of it", () => {
    const [row] = yourThreadsOf(
      data({
        follows: [follow("a", { level: "all", lastReadAt: "2026-12-12T00:00:00Z" })],
        roots: [root("a")],
        replies: [reply("a1", "a", "a", "x", "2026-12-10T00:00:00Z"), reply("a2", "a", "a", "x", "2026-12-13T00:00:00Z"), reply("a3", "a", "a", "x", "2026-12-14T00:00:00Z")],
      }),
      now,
    );
    expect(row.unseen).toBe(2);
    expect(row.to).toContain("a2");
  });

  it("Replies to me and mentions counts only replies to the reader and mentions of them, never the reader's own", () => {
    const [row] = yourThreadsOf(
      data({
        follows: [follow("a")],
        roots: [root("a")],
        mentions: new Set(["m1"]),
        replies: [
          reply("mine", "a", "a", "me", "2026-12-10T00:00:00Z"),
          reply("toMe", "a", "mine", "x", "2026-12-11T00:00:00Z"),
          reply("other", "a", "a", "y", "2026-12-12T00:00:00Z"),
          reply("m1", "a", "a", "z", "2026-12-13T00:00:00Z"),
        ],
      }),
      now,
    );
    expect(row.unseen).toBe(2);
    expect(row.at).toBe("2026-12-13T00:00:00Z");
  });

  it("the starter hears every reply; muted threads are not listed", () => {
    const rows = yourThreadsOf(
      data({
        follows: [follow("a", { reason: "started" }), follow("b", { level: "muted" })],
        roots: [root("a", "me"), root("b")],
        replies: [reply("a1", "a", "a", "x", "2026-12-10T00:00:00Z"), reply("b1", "b", "b", "x", "2026-12-16T00:00:00Z")],
      }),
      now,
    );
    expect(rows.map((row) => [row.id, row.unseen])).toEqual([["a", 1]]);
    expect(rows[0].line.startsWith(THREADS_COPY.why.started)).toBe(true);
  });

  it("waiting rows say kind, space and age", () => {
    const [row] = waitingRowsOf([{ id: "w", title: "Help me", body: "", kind: "ask_for_help", authorId: "sam", createdAt: "2026-12-17T04:00:00Z", space: { id: "s", slug: "apps", name: "Apps and coding" } }], now);
    expect(row.title).toBe("Help me");
    expect(row.line).toMatch(/ · Apps and coding · 8h$/);
  });
});
