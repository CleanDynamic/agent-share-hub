// SW-03 P2: a step's snapshot carries its group; Changed since for a group, tile by tile.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { groupedMaking, groupedTree } from "@/dev/fixtures/grouped";
import { readerSteps, readerMap } from "@/lib/build/readerSteps";
import { changedSince, readSnapshot, type PieceSnapshot } from "@/lib/social/work";
import { buildPieceDirectory } from "@/pages/site/build/commentPieces";
import { outputChoiceLabel } from "@/components/social/CommentWork";

import { groupChanges, groupChangesLine, groupSnapshotOf, type GroupSnapshot } from "./groupSnapshot";

const head: PieceSnapshot = { type: "prompt", title: "Build the router", payload: { text: "Build it." } };
const tile = (id: string, type: string, text: string, number: string) => ({ id, type, title: type, payload: { text }, number });
const group = (tiles: ReturnType<typeof tile>[], number = "2") => groupSnapshotOf(head, number, tiles);

describe("groupSnapshotOf", () => {
  it("keeps the instruction and the tiles sent with it, in order, each with its role and place", () => {
    const snap = groupSnapshotOf(head, "2", [tile("d", "dataset", "x", "2.2"), tile("c", "code", "y", "2.3")], [{ id: "o", number: "2.4", name: "plan.md" }]);
    expect(snap.role).toBe("instruction");
    expect(snap.children?.map((child) => [child.id, child.role, child.at, child.number])).toEqual([
      ["d", "sent", 2, "2.2"],
      ["c", "sent", 3, "2.3"],
    ]);
    expect(snap.outputs).toEqual([{ id: "o", number: "2.4", name: "plan.md" }]);
  });

  it("over the limit keeps the instruction and names the rest", () => {
    const snap = groupSnapshotOf(head, "2", [tile("d", "dataset", "x".repeat(200), "2.2"), tile("c", "code", "y", "2.3"), tile("e", "code", "z", "2.4")], [], 100);
    expect(snap.children).toBeUndefined();
    expect(snap.more).toBe(3);
    expect(snap.payload.text).toBe("Build it.");
  });

  it("reads back through readSnapshot with its group", () => {
    const snap = readSnapshot(JSON.parse(JSON.stringify(group([tile("d", "dataset", "x", "2.2")]))));
    expect(snap?.children?.[0]).toMatchObject({ id: "d", role: "sent", at: 2, number: "2.2" });
  });
});

describe("groupChanges", () => {
  const before = group([tile("d", "dataset", "rows", "2.2"), tile("c", "code", "trace", "2.3")]);

  it("is empty when nothing changed", () => {
    expect(groupChanges(before, group([tile("d", "dataset", "rows", "2.2"), tile("c", "code", "trace", "2.3")]))).toEqual([]);
  });

  it("names an edited tile by the snapshot's number", () => {
    const changes = groupChanges(before, group([tile("d", "dataset", "rows", "2.2"), tile("c", "code", "new trace", "2.3")]));
    expect(changes).toEqual([{ kind: "edited", id: "c", number: "2.3", role: "sent" }]);
    expect(groupChangesLine(changes)).toBe("Step 2.3 edited");
  });

  it("counts an added tile", () => {
    const changes = groupChanges(before, group([tile("d", "dataset", "rows", "2.2"), tile("c", "code", "trace", "2.3"), tile("i", "document", "", "2.4")]));
    expect(groupChangesLine(changes)).toBe("1 tile added");
  });

  it("names a tile taken out", () => {
    const changes = groupChanges(before, group([tile("d", "dataset", "rows", "2.2")]));
    expect(groupChangesLine(changes)).toBe("Step 2.3 taken out");
  });

  it("names a tile moved within the group", () => {
    const changes = groupChanges(before, group([tile("c", "code", "trace", "2.2"), tile("d", "dataset", "rows", "2.3")]));
    expect(changes.map((change) => change.kind)).toEqual(["moved"]);
    expect(groupChangesLine(changes)).toBe("Step 2.2 moved");
  });

  it("pairs a tile by kind when its id changed (a rebuild)", () => {
    expect(groupChanges(before, group([tile("d2", "dataset", "rows", "2.2"), tile("c2", "code", "trace", "2.3")]))).toEqual([]);
  });

  it("an old one-tile snapshot is compared with the instruction only: what grouping put with it is not a change", () => {
    const old: GroupSnapshot = { type: "prompt", title: "Build the router", payload: { text: "Build it." } };
    expect(changedSince(old, before)).toBe("same");
    expect(changedSince({ ...old, payload: { text: "Build it again." } }, before)).toBe("changed");
  });
});

describe("the directory's snapshots (SW-03 P2)", () => {
  const steps = readerSteps(groupedTree, groupedMaking);
  const files = readerMap(groupedTree, groupedMaking).files;
  const directory = buildPieceDirectory({ steps, groups: [], making: groupedMaking, build: { id: "b", title: "Router", slug: null }, files });

  it("a step's snapshot holds what was sent with it and names its output", () => {
    const snap = directory.get({ kind: "step", id: "g1" })?.snapshot;
    expect(snap?.children?.map((child) => [child.number, child.title])).toEqual([
      ["1.2", "tickets.csv"],
      ["1.3", "owner/support-bot"],
      ["1.4", "categories.png"],
    ]);
    expect(snap?.outputs?.map((output) => [output.number, output.name])).toEqual([["1.5", "routing-plan.md"]]);
  });

  it("the output picker lists each step, then its tiles indented under it", () => {
    const labels = directory.steps.map(outputChoiceLabel);
    expect(labels).toContain("Step 1 · Plan the ticket router");
    expect(labels).toContain("    Step 1.5 · routing-plan.md");
    expect(directory.get({ kind: "step", id: "g5" })?.name).toBe("Step 1.5");
  });
});
