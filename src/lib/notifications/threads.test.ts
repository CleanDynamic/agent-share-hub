// CN-09 H14, H15: the thread a notification is in, whether it is muted, and whether it was opened somewhere else.

import { beforeEach, describe, expect, it, vi } from "vitest";

const tables: Record<string, { data?: unknown[]; error?: { code: string } }> = {};
vi.mock("@/lib/social/types", async (original) => ({
  ...(await original<typeof import("@/lib/social/types")>()),
  currentUserId: () => Promise.resolve("me"),
  db: {
    from: (table: string) => {
      const answer = () => Promise.resolve({ data: tables[table]?.error ? null : (tables[table]?.data ?? []), error: tables[table]?.error ?? null });
      let ids: readonly string[] | null = null;
      const chain: Record<string, unknown> = {};
      for (const name of ["select", "eq", "limit", "order"]) chain[name] = () => chain;
      chain.in = (column: string, values: readonly string[]) => {
        if (column === "id") ids = values;
        return chain;
      };
      chain.then = (resolve: (value: unknown) => unknown) => answer().then((response) => resolve(ids && response.data ? { ...response, data: (response.data as { id: string }[]).filter((row) => ids?.includes(row.id)) } : response));
      return chain;
    },
  },
}));

import { forgetPostFollows } from "@/lib/openbuilds/follows";
import { forgetThreadReads } from "@/lib/watch/threadReads";
import { forgetWatches } from "@/lib/watch/watchStore";

import { readInThread, resolveNotificationThreads } from "./threads";
import type { NotificationRow } from "./types";

const row = (over: Partial<NotificationRow>): NotificationRow => ({ id: "n1", recipient_id: "me", actor_id: "a", notification_type: "comment", body: null, target_type: "build_comment", target_id: "c1", metadata: { build_id: "b1" }, is_read: false, read_at: null, created_at: "2026-10-12T10:00:00Z", ...over });
const builds = new Map([["b1", { id: "b1", slug: "bakery", title: "Bakery" }]]);

beforeEach(() => {
  for (const key of Object.keys(tables)) delete tables[key];
  forgetWatches();
  forgetThreadReads();
  forgetPostFollows();
});

describe("a notification's thread", () => {
  it("is its comment's piece, and a reply's is its comment's", async () => {
    tables.build_comments = { data: [{ id: "c1", parent_id: null, node_id: "s4", session_key: null, part_key: null }, { id: "c2", parent_id: "c1", node_id: null, session_key: null, part_key: null }] };
    tables.watches = { data: [{ address: "/b2/bakery#node-s4" }] };
    tables.thread_reads = { data: [{ thread_key: "/b2/bakery#node-s4", read_at: "2026-10-12T11:00:00Z" }] };
    const threads = await resolveNotificationThreads([row({}), row({ id: "n2", target_id: "c2" })], builds, new Map());
    const expected = { kind: "build", key: "/b2/bakery#node-s4", muted: true, readAt: "2026-10-12T11:00:00Z" };
    expect([threads.get("n1"), threads.get("n2")]).toEqual([expected, expected]);
  });

  it("is the post for a reply in one, with CM-09's level", async () => {
    tables.post_follows = { data: [{ post_id: "p1", level: "muted", suggestions: true, reason: "replied", last_read_at: null, created_at: "2026-10-01T00:00:00Z" }] };
    const threads = await resolveNotificationThreads([row({ target_type: "post", target_id: "r1", notification_type: "post_reply" })], builds, new Map([["post:r1", { id: "r1", type: "post", title: null, slug: null, extra: { root_id: "p1" } }]]));
    expect(threads.get("n1")).toEqual({ kind: "post", key: "p1", muted: true, readAt: null });
  });

  it("offers no level while the tables are missing", async () => {
    tables.build_comments = { data: [{ id: "c1", parent_id: null, node_id: null, session_key: null, part_key: null }] };
    tables.watches = { error: { code: "PGRST205" } };
    tables.thread_reads = { error: { code: "PGRST205" } };
    const threads = await resolveNotificationThreads([row({}), row({ id: "n3", notification_type: "follow", target_type: "profile" })], builds, new Map());
    expect(threads.get("n1")).toEqual({ kind: "build", key: "/b2/bakery#comments", muted: null, readAt: null });
    expect(threads.has("n3")).toBe(false);
  });

  it("reads a row whose thread was opened after it came, and no other", () => {
    const thread = { kind: "build" as const, key: "k", muted: false, readAt: "2026-10-12T11:00:00Z" };
    expect(readInThread(row({}), thread)).toBe(true);
    expect(readInThread(row({ created_at: "2026-10-12T12:00:00Z" }), thread)).toBe(false);
    expect(readInThread(row({ is_read: true }), undefined)).toBe(true);
    expect(readInThread(row({}), undefined)).toBe(false);
  });
});
