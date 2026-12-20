// CN-00 Part 5: events that belong together (H3). A build and its reply are one group.

import { describe, expect, it } from "vitest";

import { groupEvents } from "./groupEvents";

type Row = { id: string; groupId?: string | null; kind: "published" | "post_reply" | "comment"; at: string };

const build: Row = { id: "n1", groupId: "g1", kind: "published", at: "2026-12-20T10:00:00Z" };
const reply: Row = { id: "n2", groupId: "g1", kind: "post_reply", at: "2026-12-20T10:00:05Z" };
const comment: Row = { id: "n3", kind: "comment", at: "2026-12-20T09:00:00Z" };

describe("groupEvents", () => {
  it("makes one group for a build and its reply", () => {
    const groups = groupEvents([reply, build]);
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe("g1");
    expect(groups[0].events.map((one) => one.id)).toEqual(["n2", "n1"]);
  });

  it("leads with the row the order puts first: the build, not the reply", () => {
    const [group] = groupEvents([reply, build], { leadOrder: (a, b) => Number(a.kind !== "published") - Number(b.kind !== "published") });
    expect(group.lead.id).toBe("n1");
  });

  it("a row with no group id stands alone, before the migration and after", () => {
    const groups = groupEvents([{ ...build, groupId: null }, { ...reply, groupId: undefined }, comment]);
    expect(groups.map((group) => group.key)).toEqual(["n1", "n2", "n3"]);
  });

  it("keeps the order given: a group stands where its first row stands, and a later row never moves it up", () => {
    const groups = groupEvents([reply, comment, build]);
    expect(groups.map((group) => group.key)).toEqual(["g1", "n3"]);
  });

  it("two groups stay two", () => {
    const other: Row = { id: "n4", groupId: "g2", kind: "published", at: "2026-12-20T11:00:00Z" };
    expect(groupEvents([build, other, reply]).map((group) => group.events.length)).toEqual([2, 1]);
  });
});
