// CM-10: a space keeps a runner, a handover is recorded, a moved post leaves a redirect, and Run by reads as people.

import { describe, expect, it } from "vitest";

import { handOver, keepsARunner, movedLine, redirectsOf, runByLine, staffOf, type RoleRow } from "@/lib/openbuilds/spaceRoles";

const rows: RoleRow[] = [
  { userId: "kit", role: "runner" },
  { userId: "ola", role: "moderator" },
  { userId: "ana", role: "member" },
];

describe("a space keeps a runner", () => {
  it("refuses the last runner leaving or stepping down", () => {
    expect(keepsARunner(rows, { userId: "kit", role: null })).toBe(false);
    expect(keepsARunner(rows, { userId: "kit", role: "moderator" })).toBe(false);
  });

  it("lets a runner go once another runs it, and lets anyone else leave", () => {
    const two: RoleRow[] = [...rows, { userId: "maya", role: "runner" }];
    expect(keepsARunner(two, { userId: "kit", role: null })).toBe(true);
    expect(keepsARunner(rows, { userId: "ola", role: null })).toBe(true);
    expect(keepsARunner(rows, { userId: "ana", role: "moderator" })).toBe(true);
  });
});

describe("handing a space over", () => {
  it("makes the member a runner, keeps the old runner as a moderator, and records it", () => {
    const { rows: after, record } = handOver(rows, "kit", "ana", "2026-12-17T10:00:00Z");
    expect(after).toEqual([
      { userId: "kit", role: "moderator" },
      { userId: "ola", role: "moderator" },
      { userId: "ana", role: "runner" },
    ]);
    expect(record).toEqual({ from: "kit", to: "ana", at: "2026-12-17T10:00:00Z" });
    expect(keepsARunner(after, { userId: "kit", role: null })).toBe(true);
  });

  it("is only for a runner, to someone else who is a member", () => {
    expect(() => handOver(rows, "ola", "ana", "")).toThrow("Only a runner hands a space over.");
    expect(() => handOver(rows, "kit", "kit", "")).toThrow("Hand it to someone else.");
    expect(() => handOver(rows, "kit", "stranger", "")).toThrow("They need to be a member first.");
  });
});

describe("a moved post", () => {
  const to = { slug: "apps-and-coding", name: "Apps and coding" };
  it("leaves a redirect in the space it left, newest first, once each, with its reason", () => {
    const out = redirectsOf([
      { post_id: "p1", reason: "Fits better there", moved_at: "2026-12-01T00:00:00Z", to, post: { title: "Scorer is slow", body: "" } },
      { post_id: "p2", reason: "About apps", moved_at: "2026-12-03T00:00:00Z", to, post: { title: null, body: "\nFirst line\nmore" } },
      { post_id: "p1", reason: "Older move", moved_at: "2026-11-01T00:00:00Z", to, post: { title: "Scorer is slow", body: "" } },
    ]);
    expect(out.map((move) => [move.postId, move.title, move.reason])).toEqual([
      ["p2", "First line", "About apps"],
      ["p1", "Scorer is slow", "Fits better there"],
    ]);
    expect(movedLine(out[0].to.name)).toBe("Moved to Apps and coding");
  });

  it("never points at a hidden post", () => {
    expect(redirectsOf([{ post_id: "p1", reason: "x", moved_at: "2026-12-01T00:00:00Z", to, post: { title: "T", hidden_by: "mod" } }])).toEqual([]);
  });
});

describe("Run by", () => {
  it("names the runners, and before the migration the creator", () => {
    expect(runByLine([{ handle: "kit", name: null }])).toBe("Run by @kit");
    expect(runByLine([{ handle: "kit", name: null }, { handle: null, name: "Ana" }, { handle: "maya", name: null }])).toBe("Run by @kit, Ana and @maya");
    expect(runByLine([])).toBeNull();
    const creator = { id: "sam", handle: "sam", name: null, avatarUrl: null };
    expect(staffOf([], creator, null).runners).toEqual([creator]);
    expect(staffOf([], creator, true).runners).toEqual([]);
  });
});
