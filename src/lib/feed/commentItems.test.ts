// CS-13: Home's comment item. One item per build; only the builder's builds and the builds the reader commented on are asked
// about; the reader's own comments, hidden ones and deleted ones are not counted.

import { beforeEach, describe, expect, it, vi } from "vitest";

import { commentItemsOf, listCommentItems, newestKind } from "./commentItems";

const builds = new Map([
  ["b1", { slug: "bakery", title: "Bakery homepage", reason: "built" as const }],
  ["b2", { slug: "cafe", title: "Café homepage", reason: "commented" as const }],
]);
const row = (build_id: string, author_id: string, created_at: string, extra: object = {}) => ({ build_id, author_id, created_at, ...extra });

describe("commentItemsOf", () => {
  it("makes one item per build with its count, its newest time and why the reader is told", () => {
    const items = commentItemsOf([row("b1", "kofi", "2026-12-03T10:00:00Z"), row("b1", "lee", "2026-12-03T12:00:00Z"), row("b2", "kofi", "2026-12-03T11:00:00Z")], builds, "maya");
    expect(items.map((item) => [item.buildId, item.count, item.at, item.reason])).toEqual([
      ["b1", 2, "2026-12-03T12:00:00Z", "built"],
      ["b2", 1, "2026-12-03T11:00:00Z", "commented"],
    ]);
  });

  it("leaves out the reader's own comments, hidden and deleted ones, and builds it was not asked about", () => {
    const items = commentItemsOf(
      [row("b1", "maya", "2026-12-03T10:00:00Z"), row("b1", "kofi", "2026-12-03T10:00:00Z", { is_hidden: true }), row("b1", "kofi", "2026-12-03T10:00:00Z", { deleted_at: "2026-12-03T11:00:00Z" }), row("b9", "kofi", "2026-12-03T10:00:00Z")],
      builds,
      "maya",
    );
    expect(items).toEqual([]);
  });

  it("says what the newest comment is", () => {
    expect(commentItemsOf([row("b1", "kofi", "2026-12-03T10:00:00Z", { work_kind: "suggestion" }), row("b1", "lee", "2026-12-03T09:00:00Z")], builds, "maya")[0].newest).toBe("suggestion");
    expect(newestKind("output")).toBe("output");
    expect(newestKind(null)).toBe("comment");
  });
});

describe("listCommentItems", () => {
  const state = vi.hoisted(() => ({ calls: [] as { table: string; method: string; args: unknown[] }[], answers: {} as Record<string, unknown[]> }));
  const calls = state.calls;

  vi.mock("@/lib/social/types", () => {
    const builder = (table: string) => {
      const { calls } = state;
      const self: Record<string, unknown> = {};
      for (const method of ["select", "eq", "neq", "in", "gt", "order", "limit"]) {
        self[method] = (...args: unknown[]) => {
          calls.push({ table, method, args });
          return self;
        };
      }
      self.then = (resolve: (value: unknown) => unknown) => {
        const key = `${table}:${calls.filter((call) => call.table === table && call.method === "select").length}`;
        return Promise.resolve({ data: state.answers[key] ?? state.answers[table] ?? [], error: null }).then(resolve);
      };
      return self;
    };
    return { db: { from: builder } };
  });

  beforeEach(() => {
    calls.length = 0;
    state.answers = {};
  });

  it("asks only about the reader's builds and the builds they commented on, by other people, since the time given", async () => {
    state.answers = {
      "builds:1": [{ id: "b1", slug: "bakery", title: "Bakery homepage" }],
      "build_comments:1": [{ build_id: "b2" }],
      "builds:2": [{ id: "b2", slug: "cafe", title: "Café homepage" }],
      "build_comments:2": [row("b1", "kofi", "2026-12-03T10:00:00Z"), row("b2", "lee", "2026-12-03T11:00:00Z")],
    };
    const items = await listCommentItems("maya", "2026-12-01T00:00:00Z");
    expect(items.map((item) => [item.slug, item.reason])).toEqual([["cafe", "commented"], ["bakery", "built"]]);
    expect(calls.some((call) => call.method === "eq" && call.args[0] === "creator_id" && call.args[1] === "maya")).toBe(true);
    expect(calls.some((call) => call.method === "eq" && call.args[0] === "author_id" && call.args[1] === "maya")).toBe(true);
    expect(calls.some((call) => call.method === "neq" && call.args[0] === "author_id" && call.args[1] === "maya")).toBe(true);
    expect(calls.some((call) => call.method === "gt" && call.args[0] === "created_at" && call.args[1] === "2026-12-01T00:00:00Z")).toBe(true);
  });

  it("reads nothing about comments for a reader with no builds and no comments", async () => {
    expect(await listCommentItems("maya", "2026-12-01T00:00:00Z")).toEqual([]);
    expect(calls.filter((call) => call.table === "build_comments" && call.method === "gt")).toHaveLength(0);
  });
});
